// Tests that each package entry point can be loaded from ESM code as well as
// with require(). D-Portal is ESM and uses default imports; named imports are
// checked too, because Node finds a CommonJS module's named exports by reading
// its source, and some ways of writing the exports hide them.

const test=require("node:test")
const assert=require("node:assert/strict")

for( let name of ["day","month","year"] )
{
	test(`ESM code can import by_date and tables by name from ${name}.js`,async function()
	{
		let mod=await import(`../${name}.js`)
		// Node 24 adds a "module.exports" key to every CommonJS module's namespace
		let named=Object.keys(mod).filter(function(key){ return key!="default" && key!="module.exports" })
		assert.deepEqual(named.sort(),["by_date","tables"])
		assert.equal(mod.by_date,mod.default.by_date)
		assert.equal(mod.tables,mod.default.tables)
		assert.equal(typeof mod.by_date(100,"GBP","USD","2010"),"number")
	})
}

test("ESM code can import create by name from create.js",async function()
{
	let mod=await import("../create.js")
	assert.equal(typeof mod.create,"function")
})

test("ESM code can import from_dir by name from from_dir.js",async function()
{
	let mod=await import("../from_dir.js")
	assert.equal(typeof mod.from_dir,"function")
})
