// Copyright (c) 2020 Kriss Blank
// Licensed under the MIT license whose full text can be found at http://opensource.org/licenses/MIT

var csv=exports;

const fs=require('fs')
const path=require('path')
const util=require('util')
const data_files=require('./data_files.js')
const ls=function(a) { console.log(util.inspect(a,{depth:null})) }

// dir holds the usd_to_xxx JSON files, and the CSV files are written next to
// them. With no dir, the package's json/ is read and its csv/ is written.
csv.all=async function(dir)
{
	let json_dir=dir||path.join(__dirname,"..","json")
	let csv_dir=dir||path.join(__dirname,"..","csv")

	for( let name of ["usd_to_xxx_by_day","usd_to_xxx_by_month","usd_to_xxx_by_year"] )
	{
		csv.writefile( name , JSON.parse( fs.readFileSync(path.join(json_dir,name+".json"),{encoding:"utf8"}) ) , csv_dir )
	}
}



// write the csv versions of the json data to disk

csv.writefile=function(name,data,dir)
{
	let filename=path.join(dir,name+".csv")
	let parts=[]

	let names_used={}

	for( let date in data)
	{
		let row=data[date]
		for( let name in row)
		{
			names_used[name]=true
		}
	}

	let names=[]
	for( let name in names_used)
	{
		names.push(name)
	}
	names.sort()

	parts.push("DATE")
	for( let name of names)
	{
		parts.push(","+name)
	}
	parts.push("\n")

	for( let date in data)
	{
		let row=data[date]
		let s=date
		let c=1

		for( let name of names)
		{
			if( row[name] !== undefined )
			{
				s=s+(",".repeat(c))+row[name]
				c=1
			}
			else
			{
				c=c+1
			}
		}

		parts.push(s+"\n")
	}

	data_files.write_atomic(filename,parts.join(""))
}
