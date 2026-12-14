// Tests for reading, merging and writing the JSON data files.

const test=require("node:test")
const assert=require("node:assert/strict")
const fs=require("fs")
const os=require("os")
const path=require("path")

const data_files=require("../js/data_files.js")

let make_dir=function(t)
{
	let dir=fs.mkdtempSync(path.join(os.tmpdir(),"freechange-data-files-"))
	t.after(function(){ fs.rmSync(dir,{recursive:true}) })
	return dir
}

test("read_json returns {} for a file that does not exist",function(t)
{
	assert.deepEqual(data_files.read_json(path.join(make_dir(t),"missing.json")),{})
})

test("read_json names a file that is not valid JSON",function(t)
{
	let filename=path.join(make_dir(t),"bad.json")
	fs.writeFileSync(filename,"{ \"2010\": ")
	assert.throws(function(){ data_files.read_json(filename) },/cannot parse .*bad\.json/)
})

test("write_json writes sorted keys with a one-space indent and a final newline",function(t)
{
	let filename=path.join(make_dir(t),"out.json")
	data_files.write_json(filename,{ b:1, a:{ d:2, c:3 } })
	assert.equal(fs.readFileSync(filename,{encoding:"utf8"}),'{\n "a": {\n  "c": 3,\n  "d": 2\n },\n "b": 1\n}\n')
})

test("write_json replaces an existing file and leaves no temporary file",function(t)
{
	let dir=make_dir(t)
	let filename=path.join(dir,"out.json")
	fs.writeFileSync(filename,"old")
	data_files.write_json(filename,{ a:1 })
	assert.deepEqual(data_files.read_json(filename),{ a:1 })
	assert.deepEqual(fs.readdirSync(dir),["out.json"])
})

test("a failed write removes its temporary file and reports the error",function(t)
{
	let dir=make_dir(t)
	let filename=path.join(dir,"out.json")
	fs.mkdirSync(filename) // a folder in the way, so the rename fails
	fs.writeFileSync(path.join(filename,"keep"),"")
	assert.throws(function(){ data_files.write_json(filename,{ a:1 }) })
	assert.deepEqual(fs.readdirSync(dir),["out.json"])
})

test("merge_by_date keeps old dates and lets a fresh date replace the old entry",function()
{
	let fresh={ "2020":{ GBP:0.8 } }
	let old={ "2019":{ GBP:0.7 }, "2020":{ GBP:0.75, EUR:0.9 } }
	assert.deepEqual(data_files.merge_by_date(fresh,old),{ "2019":{ GBP:0.7 }, "2020":{ GBP:0.8 } })
})

test("merge_by_currency also keeps old currencies missing from a fresh date",function()
{
	let fresh={ "2020":{ GBP:0.8 } }
	let old={ "2019":{ GBP:0.7 }, "2020":{ GBP:0.75, EUR:0.9 } }
	assert.deepEqual(data_files.merge_by_currency(fresh,old),{ "2019":{ GBP:0.7 }, "2020":{ GBP:0.8, EUR:0.9 } })
})

test("the merges do not change their inputs",function()
{
	for( let merge of [data_files.merge_by_date,data_files.merge_by_currency] )
	{
		let fresh={ "2020":{ GBP:0.8 } }
		let old={ "2019":{ GBP:0.7 }, "2020":{ GBP:0.75, EUR:0.9 } }
		merge(fresh,old)
		assert.deepEqual(fresh,{ "2020":{ GBP:0.8 } })
		assert.deepEqual(old,{ "2019":{ GBP:0.7 }, "2020":{ GBP:0.75, EUR:0.9 } })
	}
})

test("update_json merges fresh data into the file and writes it back",function(t)
{
	let filename=path.join(make_dir(t),"rates.json")
	data_files.write_json(filename,{ "2019":{ GBP:0.7 } })
	data_files.update_json(filename,{ "2020":{ GBP:0.8 } },data_files.merge_by_date)
	assert.deepEqual(data_files.read_json(filename),{ "2019":{ GBP:0.7 }, "2020":{ GBP:0.8 } })
})

test("copy_missing copies only the files the folder lacks and the source has",function(t)
{
	let from=make_dir(t)
	let dir=make_dir(t)
	fs.writeFileSync(path.join(from,"a.json"),"from a")
	fs.writeFileSync(path.join(from,"b.json"),"from b")
	fs.writeFileSync(path.join(dir,"b.json"),"own b")

	let copied=data_files.copy_missing(dir,from,["a.json","b.json","c.json"])

	assert.deepEqual(copied,["a.json"])
	assert.equal(fs.readFileSync(path.join(dir,"a.json"),{encoding:"utf8"}),"from a")
	assert.equal(fs.readFileSync(path.join(dir,"b.json"),{encoding:"utf8"}),"own b")
	assert.deepEqual(fs.readdirSync(dir).sort(),["a.json","b.json"])
})

test("update_json creates the file if it does not exist yet",function(t)
{
	let filename=path.join(make_dir(t),"rates.json")
	data_files.update_json(filename,{ "2020":{ GBP:0.8 } },data_files.merge_by_currency)
	assert.deepEqual(data_files.read_json(filename),{ "2020":{ GBP:0.8 } })
})
