// Copyright (c) 2020 Kriss Blank
// Licensed under the MIT license whose full text can be found at http://opensource.org/licenses/MIT


exports.date_to_idx=function(date)
{
	let dat
	if(date)
	{
		try{
			const datePattern = /(\d{4})/
			const [, year ] = datePattern.exec(date)
			dat = new Date(Date.UTC(year,0,1))
		}catch(e){}
	}
	if(dat===undefined)
	{
		dat=new Date()
	}

	return (dat.getUTCFullYear()-1970)
}

exports.idx_to_date=function(idx)
{
	let y=1970+idx

	let yyyy=""+y ; while(yyyy.length<4) { yyyy="0"+yyyy }

	return yyyy
}


// build a lookup table for this resolution from usd_to_xxx_by_year data
exports.build=function(rawdata)
{
	let table={ date_to_idx:exports.date_to_idx, idx_to_date:exports.idx_to_date }
	require("./exchange_data.js").build(table,rawdata)
	return table
}
