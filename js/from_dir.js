// Copyright (c) 2020 Kriss Blank
// Licensed under the MIT license whose full text can be found at http://opensource.org/licenses/MIT

// Build a converter from usd_to_xxx_by_*.json files in a directory.
// Node only, as it reads files.

let fs=require("fs")
let path=require("path")

let create=require("./create.js").create

let resolutions=["day","month","year"]


// resolution is the finest resolution to load: "day" (the default) loads
// all three files, "month" loads month and year, "year" loads year only.
exports.from_dir=function(dir,resolution)
{
	resolution=resolution||"day"
	let start=resolutions.indexOf(resolution)
	if(start<0) { throw new Error(`freechange: unknown resolution "${resolution}", use day, month or year`) }

	let data={}
	for( let name of resolutions.slice(start) )
	{
		let filename=path.join(dir,`usd_to_xxx_by_${name}.json`)
		let text
		try{ text=fs.readFileSync(filename,{encoding:"utf8"}) }
		catch(e){ throw new Error(`freechange: cannot read ${filename}: ${e.message}`) }
		try{ data[name]=JSON.parse(text) }
		catch(e){ throw new Error(`freechange: cannot parse ${filename}: ${e.message}`) }
	}

	return create(data)
}
