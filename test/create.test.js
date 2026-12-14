// Tests for create() and from_dir() using small hand-written data.
// These do not depend on the bundled json/ data.

const test=require("node:test")
const assert=require("node:assert/strict")
const fs=require("fs")
const os=require("os")
const path=require("path")

const { create }=require("../create.js")
const { from_dir }=require("../from_dir.js")

// GBP has a rate at every resolution. TRL has no daily rate and HTG has
// only yearly rates, to exercise each fallback.
let fixture=function()
{
	return {
		day:{
			"2010-01-15":{ USD:1, GBP:0.5 },
		},
		month:{
			"2010-01":{ USD:1, GBP:0.6, TRL:2 },
		},
		year:{
			"2009":{ USD:1, GBP:0.8, HTG:40 },
			"2010":{ USD:1, GBP:0.7, HTG:41, TRL:3 },
		},
	}
}

test("the date string length picks the starting resolution",function()
{
	let fc=create(fixture())
	assert.equal(fc.by_date(100,"GBP","USD","2010-01-15"),200) // day
	assert.equal(fc.by_date(100,"GBP","USD","2010-01"),100/0.6) // month
	assert.equal(fc.by_date(100,"GBP","USD","2010"),100/0.7) // year
})

test("day falls back to month, then month falls back to year",function()
{
	let fc=create(fixture())
	assert.equal(fc.by_date(1,"USD","TRL","2010-01-15"),2) // no daily TRL
	assert.equal(fc.by_date(1,"USD","HTG","2010-01-15"),41) // no daily or monthly HTG
})

test("dates after the data use the latest values",function()
{
	let fc=create(fixture())
	assert.equal(fc.by_date(100,"GBP","USD","2020-06-01"),200)
	assert.equal(fc.by_date(100,"GBP","USD","2020"),100/0.7)
})

test("dates before the data use the oldest yearly values",function()
{
	let fc=create(fixture())
	assert.equal(fc.by_date(100,"GBP","USD","2000"),100/0.8)
	assert.equal(fc.by_date(100,"GBP","USD","2000-05-05"),100/0.8)
	assert.equal(fc.by_date(1,"USD","TRL","2000"),3) // TRL's oldest is 2010
})

test("without day or month data, those resolutions are skipped",function()
{
	let data=fixture()
	let fc=create({ year:data.year })
	assert.equal(fc.by_date(100,"GBP","USD","2010-01-15"),100/0.7)
	assert.equal(fc.tables.day,undefined)
	assert.equal(fc.tables.month,undefined)
})

test("create() needs year data",function()
{
	assert.throws(function(){ create({ day:fixture().day }) },/needs year data/)
	assert.throws(function(){ create() },/needs year data/)
})

test("create() rejects data that is not a non-empty object",function()
{
	let year=fixture().year
	for( let bad of [{},"x",[],null,42] )
	{
		assert.throws(function(){ create({ year:bad }) },/needs year data/)
		assert.throws(function(){ create({ month:bad, year:year }) },/needs month data/)
		assert.throws(function(){ create({ day:bad, year:year }) },/needs day data/)
	}
})

test("create() rejects data keyed by another resolution's dates",function()
{
	let data=fixture()
	assert.throws(function(){ create({ day:data.year, year:data.year }) },/day data keyed by YYYY-MM-DD dates, found "2009"/)
	assert.throws(function(){ create({ month:data.day, year:data.year }) },/month data keyed by YYYY-MM dates, found "2010-01-15"/)
	assert.throws(function(){ create({ year:data.month }) },/year data keyed by YYYY dates, found "2010-01"/)
})

test("create() rejects data with no dates in its format",function()
{
	// e.g. one date's rates passed instead of the whole table
	assert.throws(function(){ create({ year:{ USD:1, GBP:0.7 } }) },/year data keyed by YYYY dates, found none/)
})

test("create() allows keys that are not dates at all",function()
{
	// the generated data has an "undefined" key, which must not stop it loading
	let data=fixture()
	data.day["undefined"]={ USD:1, GBP:0.5 }
	assert.doesNotThrow(function(){ create(data) })
})

test("each converter keeps its own data",function()
{
	let a=create(fixture())
	let data=fixture()
	data.year["2010"].GBP=0.4
	let b=create(data)
	assert.equal(a.by_date(100,"GBP","USD","2010"),100/0.7)
	assert.equal(b.by_date(100,"GBP","USD","2010"),250)
})

let write_dir=function(data)
{
	let dir=fs.mkdtempSync(path.join(os.tmpdir(),"freechange-test-"))
	for( let name in data )
	{
		fs.writeFileSync(path.join(dir,`usd_to_xxx_by_${name}.json`),JSON.stringify(data[name]))
	}
	return dir
}

test("from_dir() reads the data files from a directory",function(t)
{
	let dir=write_dir(fixture())
	t.after(function(){ fs.rmSync(dir,{recursive:true}) })
	let fc=from_dir(dir)
	assert.equal(fc.by_date(100,"GBP","USD","2010-01-15"),200)
	assert.equal(fc.by_date(100,"GBP","USD","2010-01"),100/0.6)
})

test("from_dir() loads only the requested resolution and coarser",function(t)
{
	let data=fixture()
	let dir=write_dir({ month:data.month, year:data.year }) // no day file
	t.after(function(){ fs.rmSync(dir,{recursive:true}) })
	let fc=from_dir(dir,"month")
	assert.equal(fc.tables.day,undefined)
	assert.equal(fc.by_date(100,"GBP","USD","2010-01-15"),100/0.6)
	assert.equal(from_dir(dir,"year").tables.month,undefined)
})

test("from_dir() reports a missing file or unknown resolution",function(t)
{
	let data=fixture()
	let dir=write_dir({ year:data.year })
	t.after(function(){ fs.rmSync(dir,{recursive:true}) })
	assert.throws(function(){ from_dir(dir) },/cannot read .*usd_to_xxx_by_day\.json/)
	assert.throws(function(){ from_dir(dir,"week") },/unknown resolution "week"/)
})

test("from_dir() names a file that is not valid JSON",function(t)
{
	let dir=write_dir({ year:fixture().year })
	t.after(function(){ fs.rmSync(dir,{recursive:true}) })
	fs.writeFileSync(path.join(dir,"usd_to_xxx_by_year.json"),"{ \"2010\": ")
	assert.throws(function(){ from_dir(dir,"year") },/cannot parse .*usd_to_xxx_by_year\.json/)
})

test("from_dir() on the bundled json/ matches day.js",function()
{
	let fc=from_dir(path.join(__dirname,"..","json"))
	let day=require("../day.js")
	for( let date of ["1930","1957","2010","2010-01","2010-01-15","2012-01-01",undefined] )
	{
		assert.equal(fc.by_date(100,"GBP","USD",date),day.by_date(100,"GBP","USD",date),`date ${date}`)
		assert.equal(fc.by_date(1000,"EUR","CAD",date),day.by_date(1000,"EUR","CAD",date),`date ${date}`)
	}
})
