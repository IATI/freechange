// Copyright (c) 2020 Kriss Blank
// Licensed under the MIT license whose full text can be found at http://opensource.org/licenses/MIT

// Build a converter from usd_to_xxx data passed in by the caller.
// No file access, so this also works in a browser bundle.

let exchange_year=require("./exchange_year.js")
let exchange_month=require("./exchange_month.js")
let exchange_day=require("./exchange_day.js")


let date_formats={
	day:   { pattern:/^\d{4}-\d{2}-\d{2}$/, label:"YYYY-MM-DD" },
	month: { pattern:/^\d{4}-\d{2}$/,       label:"YYYY-MM" },
	year:  { pattern:/^\d{4}$/,             label:"YYYY" },
}

// the resolution whose date format this key has, or undefined if it has none
let resolution_of_key=function(key)
{
	return Object.keys(date_formats).find(function(name){ return date_formats[name].pattern.test(key) })
}

// Each resolution must be a non-empty object keyed by dates in its own format.
// Keys in no date format are allowed, at least for now, because the generated data has one
// ("undefined", from a FRED parsing bug).
let check=function(name,it)
{
	if( (typeof it!="object") || (it===null) || Array.isArray(it) || (Object.keys(it).length==0) )
	{
		throw new Error(`freechange: create() needs ${name} data as a non-empty object of dates`)
	}

	let label=date_formats[name].label
	let keys=Object.keys(it)

	let wrong=keys.find(function(key){ let found=resolution_of_key(key) ; return found!==undefined && found!=name })
	if(wrong!==undefined)
	{
		throw new Error(`freechange: create() needs ${name} data keyed by ${label} dates, found "${wrong}"`)
	}

	if( !keys.some(function(key){ return resolution_of_key(key)==name }) )
	{
		throw new Error(`freechange: create() needs ${name} data keyed by ${label} dates, found none`)
	}
}


// data is { day, month, year }, each the parsed contents of a
// usd_to_xxx_by_*.json file. year is required, day and month are optional.
exports.create=function(data)
{
	data=data||{}

	check("year",data.year)
	if(data.day!==undefined) { check("day",data.day) }
	if(data.month!==undefined) { check("month",data.month) }

	let tables={}
	if(data.day) { tables.day=exchange_day.build(data.day) }
	if(data.month) { tables.month=exchange_month.build(data.month) }
	tables.year=exchange_year.build(data.year)

	let by_date=function(value,from_currency,to_currency,date)
	{
		let len=10
		let ret

		if(typeof date=="string") { len=date.length } // length of date string

		if(tables.day && len>7) // 2000-01-01
		{
			ret=tables.day.by_date(value,from_currency,to_currency,tables.day.clamp_date(date))
			if(ret!==undefined) { return ret }
		}

		if(tables.month && len>4) // 2000-01
		{
			ret=tables.month.by_date(value,from_currency,to_currency,tables.month.clamp_date(date))
			if(ret!==undefined) { return ret }
		}

		ret=tables.year.by_date(value,from_currency,to_currency,tables.year.clamp_date(date))
		if(ret!==undefined) { return ret }

		date=tables.year.idx_to_date(tables.year.min_idx-1) // finally deal with past values

		ret=tables.year.by_date(value,from_currency,to_currency,date)
		if(ret!==undefined) { return ret }
	}

	return { by_date:by_date, tables:tables }
}
