// Tests for how the downloader handles a source that fails: an HTTP error,
// a response it can't parse, or a response with no rates. The network is
// replaced by a fake fetch, so they need no network.

const test=require("node:test")
const assert=require("node:assert/strict")
const fs=require("fs")
const os=require("os")
const path=require("path")
const { FetchError, AbortError }=require("node-fetch-cjs")

const download=require("../js/download.js")

const html_page="<!DOCTYPE html><html><head><title>Error</title></head><body><p>Something went wrong</p></body></html>"

let response=function(status,body)
{
	return { ok:status>=200 && status<300, status:status, text:async function(){ return body } }
}

// Replace the network with answer(url, call_number), which returns a response
// or throws. Returns the list of URLs fetched. Retries don't wait.
let fake_fetch=function(t,answer)
{
	let urls=[]
	t.mock.method(download,"fetch",async function(url)
	{
		urls.push(url)
		return answer(url,urls.length)
	})
	t.mock.property(download,"retry_delays_ms",[0,0])
	return urls
}

// A folder holding every data file the downloader uses, so nothing is copied
// from the package's json/.
let make_dir=function(t)
{
	let dir=fs.mkdtempSync(path.join(os.tmpdir(),"freechange-failures-"))
	t.after(function(){ fs.rmSync(dir,{recursive:true}) })
	for( let name of download.data_filenames )
	{
		fs.writeFileSync(path.join(dir,name),"{}")
	}
	let old_rates={ "2020-01-15":{ GBP:0.8 } }
	for( let name of ["cfiati.json","imf.json","oecd_year.json"] )
	{
		fs.writeFileSync(path.join(dir,name),JSON.stringify(old_rates))
	}
	// FRED's files use its series names; USUK is USD per GBP
	fs.writeFileSync(path.join(dir,"fred.json"),JSON.stringify({ "2020-01-15":{ USUK:1.25 } }))
	fs.writeFileSync(path.join(dir,"currency_names.json"),JSON.stringify({ GBP:"Pound Sterling" }))
	return dir
}

let read_text=function(dir,name)
{
	return fs.readFileSync(path.join(dir,name),{encoding:"utf8"})
}


test("fetch_text returns the body of a successful response",async function(t)
{
	fake_fetch(t,function(){ return response(200,"Date,Rate") })
	assert.equal(await download.fetch_text("https://example.org/a.csv"),"Date,Rate")
})

test("fetch_text rejects an HTTP error, naming the URL and status, without retrying",async function(t)
{
	let urls=fake_fetch(t,function(){ return response(404,html_page) })
	await assert.rejects(download.fetch_text("https://example.org/a.csv"),{ message:"freechange: https://example.org/a.csv answered HTTP 404" })
	assert.equal(urls.length,1)
})

test("fetch_text retries a 503 and returns the body when a retry succeeds",async function(t)
{
	let urls=fake_fetch(t,function(url,call){ return call==1 ? response(503,html_page) : response(200,"Date,Rate") })
	assert.equal(await download.fetch_text("https://example.org/a.csv"),"Date,Rate")
	assert.equal(urls.length,2)
})

test("fetch_text retries a 429",async function(t)
{
	let urls=fake_fetch(t,function(url,call){ return call==1 ? response(429,"slow down") : response(200,"Date,Rate") })
	assert.equal(await download.fetch_text("https://example.org/a.csv"),"Date,Rate")
	assert.equal(urls.length,2)
})

test("fetch_text gives up after two retries",async function(t)
{
	let urls=fake_fetch(t,function(){ return response(503,html_page) })
	await assert.rejects(download.fetch_text("https://example.org/a.csv"),{ message:"freechange: https://example.org/a.csv answered HTTP 503" })
	assert.equal(urls.length,3)
})

test("fetch_text retries a failed connection",async function(t)
{
	let urls=fake_fetch(t,function(url,call)
	{
		if( call==1 )
		{
			throw new FetchError("request to https://example.org/a.csv failed, reason: connect ECONNREFUSED","system")
		}
		return response(200,"Date,Rate")
	})
	assert.equal(await download.fetch_text("https://example.org/a.csv"),"Date,Rate")
	assert.equal(urls.length,2)
})

test("fetch_text retries a timeout, and reports it once retries run out",async function(t)
{
	let urls=fake_fetch(t,function(){ throw new AbortError("The operation was aborted.") })
	await assert.rejects(download.fetch_text("https://example.org/a.csv"),/^Error: freechange: https:\/\/example\.org\/a\.csv failed: The operation was aborted\.$/)
	assert.equal(urls.length,3)
})

test("a source answering an HTTP error fails and its file is left as it was",async function(t)
{
	let dir=make_dir(t)
	let before=read_text(dir,"cfiati.json")
	fake_fetch(t,function(){ return response(404,html_page) })
	await assert.rejects(download.cfiati(dir),/answered HTTP 404/)
	assert.equal(read_text(dir,"cfiati.json"),before)
})

for( let [step,file] of [["cfiati","cfiati.json"],["imf","imf.json"],["fred","fred.json"],["oecd","oecd_year.json"]] )
{
	test(`${step} fails when the source answers 200 with a page that has no rates, and its file is left as it was`,async function(t)
	{
		let dir=make_dir(t)
		let before=read_text(dir,file)
		fake_fetch(t,function(){ return response(200,html_page) })
		await assert.rejects(download[step](dir),{ message:`freechange: ${step} gave no rates` })
		assert.equal(read_text(dir,file),before)
	})
}

test("names fails when the source answers 200 with a page that has no currency names",async function(t)
{
	let dir=make_dir(t)
	let before=read_text(dir,"currency_names.json")
	fake_fetch(t,function(){ return response(200,html_page) })
	await assert.rejects(download.names(dir),{ message:"freechange: names gave no currency names" })
	assert.equal(read_text(dir,"currency_names.json"),before)
})

test("names reports badly formed XML as no currency names, not a crash",async function(t)
{
	let dir=make_dir(t)
	t.mock.method(console,"error",function(){})
	fake_fetch(t,function(){ return response(200,"<html><body>oops<br></body></html>") })
	await assert.rejects(download.names(dir),{ message:"freechange: names gave no currency names" })
})

test("oecd fails on a response that isn't XML",async function(t)
{
	let dir=make_dir(t)
	fake_fetch(t,function(){ return response(200,"Service unavailable") })
	await assert.rejects(download.oecd(dir),/^Error: freechange: cannot parse the OECD response: /)
})

test("imf counts rates across all its months, so months with no data are fine",async function(t)
{
	let dir=make_dir(t)
	let report="Currency\tJanuary 02, 2026\nU.K. pound\t0.79\n"
	fake_fetch(t,function(url){ return response(200,url.includes("SelectDate=2026-01-01") ? report : "") })
	t.mock.timers.enable({ apis:["Date"], now:new Date("2026-06-01T00:00:00Z") })
	await download.imf(dir)
	assert.deepEqual(JSON.parse(read_text(dir,"imf.json"))["2026-01-02"],{ GBP:0.79 })
})

test("fred keeps the other series' rates when one series fails, and still reports the failure",async function(t)
{
	let dir=make_dir(t)
	t.mock.method(console,"error",function(){})
	fake_fetch(t,function(url)
	{
		let series=url.split("id=")[1]
		if( series=="DEXUSUK" )
		{
			return response(404,html_page)
		}
		return response(200,`observation_date,${series}\n2026-12-01,2.5\n`)
	})
	await assert.rejects(download.fred(dir),/^Error: freechange: fred: 1 of \d+ requests failed: https:\/\/fred\.stlouisfed\.org\/graph\/fredgraph\.csv\?id=DEXUSUK$/)
	let fred=JSON.parse(read_text(dir,"fred.json"))
	assert.equal(fred["2026-12-01"].JPUS,2.5)
	assert.equal(fred["2026-12-01"].USUK,undefined)
	assert.deepEqual(fred["2020-01-15"],{ USUK:1.25 })
})

test("imf keeps the other months' rates when one month fails, and still reports the failure",async function(t)
{
	let dir=make_dir(t)
	t.mock.method(console,"error",function(){})
	t.mock.method(console,"log",function(){})
	let report="Currency\tJanuary 02, 2026\nU.K. pound\t0.79\n"
	fake_fetch(t,function(url)
	{
		if( url.includes("SelectDate=2026-02-01") )
		{
			return response(503,html_page)
		}
		return response(200,url.includes("SelectDate=2026-01-01") ? report : "")
	})
	t.mock.timers.enable({ apis:["Date"], now:new Date("2026-06-01T00:00:00Z") })
	await assert.rejects(download.imf(dir),/^Error: freechange: imf: 1 of 24 requests failed: .*SelectDate=2026-02-01.*$/)
	assert.deepEqual(JSON.parse(read_text(dir,"imf.json"))["2026-01-02"],{ GBP:0.79 })
})

test("fred writes nothing when every series fails",async function(t)
{
	let dir=make_dir(t)
	let before=read_text(dir,"fred.json")
	t.mock.method(console,"error",function(){})
	fake_fetch(t,function(){ return response(404,html_page) })
	await assert.rejects(download.fred(dir),/^Error: freechange: fred: (\d+) of \1 requests failed: /)
	assert.equal(read_text(dir,"fred.json"),before)
})

test("all() skips a failed source, updates the rest, rebuilds, and returns the failed sources",async function(t)
{
	let dir=make_dir(t)
	t.mock.method(console,"error",function(){})
	let ran=[]
	for( let step of ["cfiati","names","imf","fred","oecd"] )
	{
		t.mock.method(download,step,async function()
		{
			ran.push(step)
			if( step=="imf" )
			{
				throw new Error("freechange: imf gave no rates")
			}
		})
	}
	let failed=await download.all(dir)
	assert.deepEqual(failed,["imf"])
	assert.deepEqual(ran,["cfiati","names","imf","fred","oecd"])
	assert.deepEqual(JSON.parse(read_text(dir,"usd_to_xxx_by_day.json"))["2020-01-15"],{ GBP:0.8, USD:1 })
})

test("all() returns no failed sources when every source works",async function(t)
{
	let dir=make_dir(t)
	for( let step of ["cfiati","names","imf","fred","oecd"] )
	{
		t.mock.method(download,step,async function(){})
	}
	assert.deepEqual(await download.all(dir),[])
})

test("the command still writes the CSVs when sources fail, then lists them and exits with 1",function(t)
{
	let dir=make_dir(t)
	// loaded before the command, so every fetch it makes answers 404
	let stub=path.join(dir,"stub.js")
	fs.writeFileSync(stub,`require(${JSON.stringify(path.join(__dirname,"..","js","download.js"))}).fetch=async function(){ return { ok:false, status:404, text:async function(){ return "" } } }\n`)
	let result=require("child_process").spawnSync(process.execPath,["--require",stub,path.join(__dirname,"..","js","cmd.js"),"download","--dir",dir,"--csv"],{ encoding:"utf8" })
	assert.equal(result.status,1)
	assert.match(result.stderr,/freechange: some sources failed \(see above\): cfiati, names, imf, fred, oecd\n$/)
	assert.ok(fs.existsSync(path.join(dir,"usd_to_xxx_by_day.csv")))
})
