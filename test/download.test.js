// Tests for building the usd_to_xxx files in a chosen folder.
// They use small saved source files, so they need no network.

const test=require("node:test")
const assert=require("node:assert/strict")
const fs=require("fs")
const os=require("os")
const path=require("path")

const download=require("../js/download.js")
const csv=require("../js/csv.js")
const { from_dir }=require("../from_dir.js")

// CodeforIATI gives GBP and EUR on the 15th; FRED gives GBP on the 16th as
// USD per GBP (series USUK), which the build inverts to 0.8.
let sources=function()
{
	return {
		"cfiati.json":{ "2020-01-15":{ GBP:0.8, EUR:0.9 } },
		"fred.json":{ "2020-01-16":{ USUK:1.25 } },
		"imf.json":{},
		"oecd.json":{},
	}
}

let make_dir=function(t,files)
{
	let dir=fs.mkdtempSync(path.join(os.tmpdir(),"freechange-download-"))
	t.after(function(){ fs.rmSync(dir,{recursive:true}) })
	for( let name in files )
	{
		fs.writeFileSync(path.join(dir,name),JSON.stringify(files[name]))
	}
	return dir
}

let read=function(dir,name)
{
	return JSON.parse(fs.readFileSync(path.join(dir,name),{encoding:"utf8"}))
}

let build=async function(dir)
{
	await download.usd_day(dir)
	await download.usd_month(dir)
	await download.usd_year(dir)
}

test("the build steps read sources from the folder and write the usd_to_xxx files there",async function(t)
{
	let dir=make_dir(t,sources())
	await build(dir)

	let day=read(dir,"usd_to_xxx_by_day.json")
	assert.deepEqual(day["2020-01-15"],{ GBP:0.8, EUR:0.9, USD:1 })
	assert.deepEqual(day["2020-01-16"],{ GBP:0.8, USD:1 })
	assert.deepEqual(read(dir,"usd_to_xxx_by_month.json")["2020-01"],{ GBP:0.8, EUR:0.9, USD:1 })
	let year=read(dir,"usd_to_xxx_by_year.json")["2020"]
	assert.deepEqual([year.GBP,year.EUR,year.USD],[0.8,0.9,1])
})

test("the year build fills gaps from the package's failsafe/year.csv",async function(t)
{
	let lines=fs.readFileSync(path.join(__dirname,"..","failsafe","year.csv"),{encoding:"utf8"}).trim().split("\n")
	let header=lines[0].split(",")
	let row=lines.find(function(line){ return line.startsWith("2020,") }).split(",")
	let dem=Number(row[header.indexOf('"DEM"')])

	let dir=make_dir(t,sources())
	await build(dir)
	assert.equal(read(dir,"usd_to_xxx_by_year.json")["2020"].DEM,dem)
})

test("dates already in the folder's output are kept",async function(t)
{
	let files=sources()
	files["usd_to_xxx_by_day.json"]={ "2019-06-01":{ GBP:0.75, USD:1 } }
	let dir=make_dir(t,files)
	await build(dir)
	assert.deepEqual(read(dir,"usd_to_xxx_by_day.json")["2019-06-01"],{ GBP:0.75, USD:1 })
	assert.deepEqual(read(dir,"usd_to_xxx_by_month.json")["2019-06"],{ GBP:0.75, USD:1 })
})

test("a data file that is not valid JSON stops the build and is left as it was",async function(t)
{
	let dir=make_dir(t,sources())
	fs.writeFileSync(path.join(dir,"usd_to_xxx_by_day.json"),"{ \"2019-06-01\": ")
	await assert.rejects(download.usd_day(dir),/cannot parse .*usd_to_xxx_by_day\.json/)
	assert.equal(fs.readFileSync(path.join(dir,"usd_to_xxx_by_day.json"),{encoding:"utf8"}),"{ \"2019-06-01\": ")
})

test("the built folder loads with from_dir",async function(t)
{
	let dir=make_dir(t,sources())
	await build(dir)
	let fc=from_dir(dir)
	assert.equal(fc.by_date(100,"GBP","USD","2020-01-15"),125)
})

test("all() refuses a folder that does not exist, before downloading anything",async function(t)
{
	let dir=path.join(make_dir(t,{}),"missing")
	await assert.rejects(download.all(dir),/download folder .*missing is not an existing folder/)
})

test("all() refuses a path that is a file, before downloading anything",async function(t)
{
	let dir=make_dir(t,{ "a.json":{} })
	await assert.rejects(download.all(path.join(dir,"a.json")),/a\.json is not an existing folder/)
})

test("the data files the downloader seeds are the ones in the package's json/",function()
{
	assert.deepEqual([...download.data_filenames].sort(),fs.readdirSync(download.default_dir).sort())
})

// Runs the command in its own process; only for cases that fail before any download.
let run_cmd=function(args)
{
	return require("child_process").spawnSync(process.execPath,[path.join(__dirname,"..","js","cmd.js"),...args],{ encoding:"utf8" })
}

test("the command reports an empty --dir in one line and exits with 1",function()
{
	let result=run_cmd(["download","--dir"])
	assert.equal(result.status,1)
	assert.equal(result.stderr,"freechange: --dir needs a folder\n")
})

test("the command reports a missing folder in one line and exits with 1",function(t)
{
	let dir=path.join(make_dir(t,{}),"missing")
	let result=run_cmd(["download","--dir",dir])
	assert.equal(result.status,1)
	assert.equal(result.stderr,`freechange: download folder ${dir} is not an existing folder\n`)
})

test("csv.all() writes the CSV files into the folder",async function(t)
{
	let dir=make_dir(t,sources())
	await build(dir)
	await csv.all(dir)
	let lines=fs.readFileSync(path.join(dir,"usd_to_xxx_by_month.csv"),{encoding:"utf8"}).split("\n")
	assert.equal(lines[0],"DATE,EUR,GBP,USD")
	assert.ok(lines.includes("2020-01,0.9,0.8,1"))
})
