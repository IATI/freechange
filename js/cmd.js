#!/usr/bin/env node
// Copyright (c) 2020 Kriss Blank
// Licensed under the MIT license whose full text can be found at http://opensource.org/licenses/MIT

var cmd=exports;

const path=require("path")

var ls=function(a) { console.log(util.inspect(a,{depth:null})); }


cmd.parse=function(argv)
{
	argv.filename_dflat=__filename
}


cmd.run=async function(argv)
{
	if( argv._[0]=="download" )
	{
		if( argv.dir==="" )
		{
			throw new Error("freechange: --dir needs a folder")
		}
		let dir=argv.dir ? path.resolve(argv.dir) : undefined
		let failed=await require("./download.js").all(dir)
		// the package's own csv/ is tracked in git, so keep it in step with json/
		if( argv.csv || !dir )
		{
			await require("./csv.js").all(dir)
		}
		if( failed.length>0 )
		{
			throw new Error(`freechange: some sources failed (see above): ${failed.join(", ")}`)
		}
		return
	}
	if( argv._[0]=="exchange" )
	{
		let freechange=require("../day.js")
		let ret=freechange.by_date( parseFloat( Number( argv._[1]) ) , argv._[2] , argv._[3] , argv._[4] && String(argv._[4]) )
		console.log(ret)
		return
	}

	// help text
	console.log(
`
>	freechange download [--dir folder] [--csv]

Fetch remote files and update the cached data. Run it regularly to keep
the rates up to date. Each source is fetched back at least to the start
of last year, so running it weekly, or at least every few months, misses
no dates.

A source that fails is skipped and keeps its old data, while the other
sources still update. FRED and IMF make one request per currency or
month, so for them only the failed requests are skipped. The failed
sources are listed at the end, and the command exits with 1.

	--dir	The folder holding the data. It must already exist. Its files
		are the starting point, and the new files are written back to
		it. Any data files it lacks are first copied from the package's
		own json/ folder. Without --dir, the package's own json/ and
		csv/ folders are updated.
	--csv	Also write CSV copies of the usd_to_xxx files into --dir.

>	freechange exchange 1.0 GBP USD 2000-01-01

Exchange from first currency into second using rates at given date. If
ommited the date will default to today and the cuurencies to USD.

`)
}

// if global.argv is set then we are inside another command so do nothing
if(!global.argv)
{
	global.argv=require('minimist')(process.argv.slice(2),{ string:["dir"], boolean:["csv"] })
	cmd.parse(global.argv)
	cmd.run(global.argv).catch(function(e)
	{
		// freechange's own errors explain themselves, so show others in full
		if( e.message.startsWith("freechange:") )
		{
			console.error(e.message)
		}
		else
		{
			console.error(e)
		}
		process.exitCode=1
	})
}
