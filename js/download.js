// Copyright (c) 2020 Kriss Blank
// Licensed under the MIT license whose full text can be found at http://opensource.org/licenses/MIT

let download=exports;

const fs=require('fs')
const path=require('path')
const util=require('util')
const ls=function(a) { console.log(util.inspect(a,{depth:null})) }


const { default: fetch } = require('node-fetch-cjs')
const https = require('https');
const httpsAgent = new https.Agent({ /* rejectUnauthorized: false, secureProtocol:"TLS_method", */ secureOptions:262144 });
const sslhax = function(){ return { agent:httpsAgent, signal:AbortSignal.timeout(60000), } }

const csvparser      = require('csv-parser')

const xml = require("sax-parser")

const jml = require('./jml.js')
const data_files=require('./data_files.js')

const csvparse=async function(data,opts)
{
	const Readable = require('stream').Readable
	return new Promise(function(resolve, reject){
		let r=[]
		let s = new Readable()
		s.push(data)
		s.push(null)
		s.pipe(csvparser(opts))
		.on('data', function(l){
			r.push(l)
		})
		.on('end',function(){
			resolve(r)
		})
	})
}

var parseDumber=function(s) { return parseFloat( (s||"").split(",").join("") ); }

// the package's own json/ folder, used when no folder is given
download.default_dir=path.join(__dirname,"..","json")

// Every data file the download steps read or write. A folder that lacks some
// of them is filled from the package's own copies before downloading, because
// the sources only serve recent data (IMF from January of last year) or are
// no longer downloaded at all (oecd.json), so their history would be lost.
download.data_filenames=[
	"cfiati.json",
	"currency_names.json",
	"fred.json",
	"imf.json",
	"oecd.json",
	"oecd_year.json",
	"usd_to_xxx_by_day.json",
	"usd_to_xxx_by_month.json",
	"usd_to_xxx_by_year.json",
]


download.currency=
{
	"HKD":{                                         fred:"HKUS", },
	"TWD":{                                         fred:"TAUS", },
	"VES":{                                         fred:"VZUS", },
	"CRC":{                            oecd:"CRI",               },
	"XDR":{                            oecd:"SDR",               },
	"TRL":{                            oecd:"TUR",               },
	"LVL":{                            oecd:"LVA",               },
	"CNY":{ imf:"Chinese yuan",        oecd:"CHN",  fred:"CHUS", },
	"EUR":{ imf:"Euro",                oecd:"EA19", fred:"USEU", },
	"JPY":{ imf:"Japanese yen",        oecd:"JPN",  fred:"JPUS", },
	"GBP":{ imf:"U.K. pound",          oecd:"GBR",  fred:"USUK", },
	"USD":{ imf:"U.S. dollar",         oecd:"USA",               },
	"DZD":{ imf:"Algerian dinar",                                },
	"AUD":{ imf:"Australian dollar",   oecd:"AUS",  fred:"USAL", },
	"BHD":{ imf:"Bahrain dinar",                                 },
	"BWP":{ imf:"Botswana pula",                                 },
	"BRL":{ imf:"Brazilian real",      oecd:"BRA",  fred:"BZUS", },
	"BND":{ imf:"Brunei dollar",                                 },
	"CAD":{ imf:"Canadian dollar",     oecd:"CAN",  fred:"CAUS", },
	"CLP":{ imf:"Chilean peso",        oecd:"CHL",               },
	"COP":{ imf:"Colombian peso",      oecd:"COL",               },
	"CZK":{ imf:"Czech koruna",        oecd:"CZE",               },
	"DKK":{ imf:"Danish krone",        oecd:"DNK",  fred:"DNUS", },
	"HUF":{ imf:"Hungarian forint",    oecd:"HUN",               },
	"ISK":{ imf:"Icelandic krona",     oecd:"ISL",               },
	"INR":{ imf:"Indian rupee",        oecd:"IND",  fred:"INUS", },
	"IDR":{ imf:"Indonesian rupiah",   oecd:"IDN",               },
	"IRR":{ imf:"Iranian rial",                                  },
	"ILS":{ imf:"Israeli New Shekel",  oecd:"ISR",               },
	"KZT":{ imf:"Kazakhstani tenge",                             },
	"KRW":{ imf:"Korean won",          oecd:"KOR",  fred:"KOUS", },
	"KWD":{ imf:"Kuwaiti dinar",                                 },
	"LYD":{ imf:"Libyan dinar",                                  },
	"MYR":{ imf:"Malaysian ringgit",                fred:"MAUS", },
	"MUR":{ imf:"Mauritian rupee",                               },
	"MXN":{ imf:"Mexican peso",        oecd:"MEX",  fred:"MXUS", },
	"NPR":{ imf:"Nepalese rupee",                                },
	"NZD":{ imf:"New Zealand dollar",  oecd:"NZL",  fred:"USNZ", },
	"NOK":{ imf:"Norwegian krone",     oecd:"NOR",  fred:"NOUS", },
	"OMR":{ imf:"Omani rial",                                    },
	"PKR":{ imf:"Pakistani rupee",                               },
	"PEN":{ imf:"Peruvian sol",                                  },
	"PHP":{ imf:"Philippine peso",                               },
	"PLN":{ imf:"Polish zloty",        oecd:"POL",               },
	"QAR":{ imf:"Qatari riyal",                                  },
	"RUB":{ imf:"Russian ruble",       oecd:"RUS",               },
	"SAR":{ imf:"Saudi Arabian riyal",                           },
	"SGD":{ imf:"Singapore dollar",                 fred:"SIUS", },
	"ZAR":{ imf:"South African rand",  oecd:"ZAF",  fred:"SFUS", },
	"LKR":{ imf:"Sri Lankan rupee",                 fred:"SLUS", },
	"SEK":{ imf:"Swedish krona",       oecd:"SWE",  fred:"SDUS", },
	"CHF":{ imf:"Swiss franc",         oecd:"CHE",  fred:"SZUS", },
	"THB":{ imf:"Thai baht",                        fred:"THUS", },
	"TTD":{ imf:"Trinidadian dollar",                            },
	"TND":{ imf:"Tunisian dinar",                                },
	"AED":{ imf:"U.A.E. dirham",                                 },
	"UYU":{ imf:"Uruguayan peso",                                },
	"VEF":{ imf:"Bolivar Fuerte",                                },
}
for( let n in download.currency ) { download.currency[n].iso=n }


// dir is the folder holding the source and usd_to_xxx files. It must exist:
// its files are the starting point, and the new files are written back to it.
// Files it lacks are first copied from the package's own json/.
download.all=async function(dir)
{
	dir=dir||download.default_dir
	if( !fs.statSync(dir,{throwIfNoEntry:false})?.isDirectory() )
	{
		throw new Error(`freechange: download folder ${dir} is not an existing folder`)
	}

	let copied=data_files.copy_missing(dir,download.default_dir,download.data_filenames)
	for( let name of copied )
	{
		console.log("Copied "+name+" from the package's own data")
	}

	await download.cfiati(dir)

	await download.names(dir)

	await download.imf(dir)
	await download.fred(dir)
	await download.oecd(dir)

	await download.usd_day(dir)
	await download.usd_month(dir)
	await download.usd_year(dir)

}


download.cfiati=async function(dir)
{

	console.log("Downloading CFIATI base data")

	let url="https://raw.githubusercontent.com/codeforIATI/imf-exchangerates/gh-pages/imf_exchangerates.csv"
	let data = await fetch(url,sslhax()).then(res => res.text())
	let lines = await csvparse( data , { separator: ',' } )


	let dump={}

	for( line of lines )
	{
		if( line[0] == "Date" ) // this is a header line
		{
		}
		else
		{
			let date=line.Date
			let value=parseDumber(line.Rate)
			var cid=(line.Currency||"").toUpperCase()
			if( !isNaN(value) && cid )
			{
				if(!dump[date]){dump[date]={}} // init
				dump[date][cid]=value
			}
		}
	}


	data_files.update_json(path.join(dir,"cfiati.json"),dump,data_files.merge_by_date)

}



download.names=async function(dir)
{

	console.log("Downloading Currency Names")

	let url1="https://www.six-group.com/dam/download/financial-information/data-center/iso-currrency/lists/list-one.xml" // active currencies
	let data1 = await fetch(url1,sslhax()).then(res => res.text())

	let url3="https://www.six-group.com/dam/download/financial-information/data-center/iso-currrency/lists/list-three.xml" // old currencies
	let data3 = await fetch(url3,sslhax()).then(res => res.text())



	var dump={}

	var mode=undefined
	var it={}
	var parse=function(data)
	{
		var parser = new xml.SaxParser(function(cb) {
			cb.onStartElementNS(function(elem, attrs, prefix, uri, namespaces) {
				mode=elem
				if((elem=="CcyNtry")||(elem=="HstrcCcyNtry"))
				{
					it={}
				}
			});
			cb.onEndElementNS(function(elem, prefix, uri) {
				mode=undefined
				if((elem=="CcyNtry")||(elem=="HstrcCcyNtry"))
				{
					if(it.Ccy && it.CcyNm)
					{
						dump[it.Ccy]=it.CcyNm
					}
					it={}
				}
			});
			cb.onCharacters(function(chars) {
				if(mode)
				{
					it[mode]=chars
				}
			});
			cb.onError(function(msg) {
				util.log('<ERROR>'+JSON.stringify(msg)+"</ERROR>");
			});
		});

		parser.parseString(data)
	}

	parse(data1.trim())
	parse(data3.trim())

	data_files.update_json(path.join(dir,"currency_names.json"),dump,data_files.merge_by_date)

}


download.imf=async function(dir)
{

	let xes_low={};
	for(let n in download.currency)
	{
		let v=download.currency[n]
		if(v.imf)
		{
			xes_low[ v.imf.toLowerCase() ] = n
		}
	}

	let dump={}

	var this_year=(new Date()).getYear()+1900; // get this year
	for(let year=this_year-1;year<=this_year;year++ )
	{
		for(let month=1;month<=12;month++ )
		{
			let month0="0"+month; if(month0.length>2) { month0=month; }

			console.log("Downloading Daily IMF data for "+year+"-"+month0)

			let url="https://www.imf.org/external/np/fin/data/rms_mth.aspx?SelectDate="+year+"-"+month0+"-01&reportType=CVSDR&tsvflag=Y"
			let data = await fetch(url,sslhax()).then(res => res.text())
			let lines = await csvparse( data , { separator: '\t' , headers: false } )

			let dates=[]
			for( line of lines )
			{
				if( line[0] == "Currency" ) // this is a header line
				{
					for( let i=1 ; true ; i++ )
					{
						if( ! line[i] ) { break }

						let dat=new Date(line[i]) // the format is the one javascript understands...
						let y=dat.getFullYear()
						let m=dat.getMonth()+1
						let d=dat.getDate()

						let yyyy=""+y ; while(yyyy.length<4) { yyyy="0"+yyyy }
						let   mm=""+m ; while(  mm.length<2) {   mm="0"+mm }
						let   dd=""+d ; while(  dd.length<2) {   dd="0"+dd }

						dates[i]=yyyy+"-"+mm+"-"+dd

					}
				}
				else // try for a currency line
				{
					var cid=xes_low[ (line[0]||"").toLowerCase() ]
					if( cid ) // valid currency
					{
						for( let i=1 ; true ; i++ )
						{
							if( ! line[i] ) { break }
							let date=dates[i]
							let value=parseDumber(line[i])
							if( !isNaN(value) )
							{
								if(!dump[date]){dump[date]={}} // init
								dump[date][cid]=value
//console.log(cid,date,value)
							}
						}
					}
				}
			}
		}
	}

	data_files.update_json(path.join(dir,"imf.json"),dump,data_files.merge_by_date)

}



download.oecd=async function(dir)
{
	let dump={}

	console.log("Downloading yearly OECD data")

	let url="https://sdmx.oecd.org/public/rest/data/OECD.SDD.NAD,DSD_NAAG@DF_NAAG_IX,/A..EXC_A.XDC_USD."
	let data = await fetch(url,sslhax()).then(res => res.text())
	let tree
	try{ tree=jml.from_xml(data) }catch(e){ console.log(data) ; console.log(e) } // ignore parse errors

	if(tree)
	{
		let date="0000-00"
		let area="unknown"
		let cid=""
		jml.walk_xpath(tree,function(it,path){

			if(path=="/message:GenericData/message:DataSet/generic:Series/generic:SeriesKey/generic:Value")
			{
				if( it.id=="REF_AREA" )
				{
					area=it.value
				}
			}
			else
			if(path=="/message:GenericData/message:DataSet/generic:Series/generic:Attributes/generic:Value")
			{
				if( it.id=="CURRENCY" )
				{
					cid=it.value
				}
			}
			else
			if(path=="/message:GenericData/message:DataSet/generic:Series/generic:Obs/generic:ObsDimension")
			{
				if( it.id=="TIME_PERIOD" )
				{
					date=it.value
				}
			}
			else
			if(path=="/message:GenericData/message:DataSet/generic:Series/generic:Obs/generic:ObsValue")
			{
				let value=parseDumber(it.value)

				if( !isNaN(value) )
				{
					if( ( cid!="EUR" ) && ( cid!="_Z" ) ) // EUR seems broken with random pre 1999 values and _Z is null?
					{
						if(!dump[date]){dump[date]={}} // init
						dump[date][cid]=value
//console.log(cid,date,value,area)
					}
				}
			}

		})
	}

	data_files.update_json(path.join(dir,"oecd_year.json"),dump,data_files.merge_by_currency)

}


download.fred=async function(dir)
{

	let dump={}
	for( let n in download.currency )
	{
		let v=download.currency[n]
		let cid=v.fred
		if(cid)
		{

			console.log("Downloading Daily FRED data for "+cid)

			let url="https://fred.stlouisfed.org/graph/fredgraph.csv?id=DEX"+cid
			let data = await fetch(url,sslhax()).then(res => res.text())
			let lines = await csvparse( data )

			for( line of lines )
			{
				let date  = line.observation_date
				let value = parseDumber(line["DEX"+cid])
				if( !isNaN(value) )
				{
					if(!dump[date]){dump[date]={}} // init
					dump[date][cid]=value
//console.log(cid,date,value)
				}
			}
		}
	}

	data_files.update_json(path.join(dir,"fred.json"),dump,data_files.merge_by_currency)


}


download.usd_day=async function(dir)
{
	let cfiati=data_files.read_json(path.join(dir,"cfiati.json"))

	let fred=data_files.read_json(path.join(dir,"fred.json"))

	let imf=data_files.read_json(path.join(dir,"imf.json"))

	let dump={}

// start with code for iati base data, which will be replaced by any other data we have
	for( let date in cfiati )
	{
		let it=cfiati[date]
		for( let n in it )
		{
			if(!dump[date]){dump[date]={}}
			dump[date][n]=it[n]
		}
	}

	let fred_currency={} // map fred id
	for( let n in download.currency )
	{
		let v=download.currency[n]
		if(v.fred)
		{
			fred_currency[v.fred]=v
		}
	}

	for( let date in fred )
	{
		let it=fred[date]
		for( let n in it )
		{
			let c=fred_currency[n]
			if(!dump[date]){dump[date]={}}
			if(n.substring(0,2)=="US") // need to convert
			{
				dump[date][c.iso]=1.0/it[n]
			}
			else
			{
				dump[date][c.iso]=it[n]
			}
		}
	}

	for( let date in imf )
	{
		let it=imf[date]
		if(it.USD)
		{
			for( let n in it )
			{
				let c=download.currency[n]
				if(!dump[date]){dump[date]={}}
				dump[date][c.iso]=it[n]/it.USD
			}
		}
	}

	for( let date in dump )
	{
		dump[date].USD=1 // USD always converts to 1
	}

console.log("updating usd_to_xxx_by_day")

	data_files.update_json(path.join(dir,"usd_to_xxx_by_day.json"),dump,data_files.merge_by_date)

}


download.usd_month=async function(dir)
{
	let oecd=data_files.read_json(path.join(dir,"oecd.json"))

	let day=data_files.read_json(path.join(dir,"usd_to_xxx_by_day.json"))

	let dump={}

	let oecd_currency={} // map fred id
	for( let n in download.currency )
	{
		let v=download.currency[n]
		if(v.oecd)
		{
			oecd_currency[v.oecd]=v
		}
	}

	for( let date in oecd )
	{
		if( /^\d+\-\d+$/.test(date) )
		{
			let it=oecd[date]
			for( let n in it )
			{
				let c=oecd_currency[n]
				if(!dump[date]){dump[date]={}}
				dump[date][c.iso]=it[n]
			}
		}
	}


	let month={}
	for( let date in day )
	{
		let date_month=date.substring(0,7)
		let it=day[date]
		for( let n in it )
		{
			if( ! month[date_month]    ) { month[date_month]={} }
			if( ! month[date_month][n] ) { month[date_month][n]=[0,0] } // bucket
			month[date_month][n][0]+=it[n]
			month[date_month][n][1]+=1
		}
	}
	for( let date in month )
	{
		let it=month[date]
		for( let n in it )
		{
			if(!dump[date]){dump[date]={}}
			dump[date][n]=it[n][0]/it[n][1] // average of all samples
		}
	}


	for( let date in dump )
	{
		dump[date].USD=1 // USD always converts to 1
	}


console.log("updating usd_to_xxx_by_month")

	data_files.update_json(path.join(dir,"usd_to_xxx_by_month.json"),dump,data_files.merge_by_date)

}


download.usd_year=async function(dir)
{
	let month=data_files.read_json(path.join(dir,"usd_to_xxx_by_month.json"))

	let dump={}

	let year={}
	for( let date in month )
	{
		let date_year=date.substring(0,4)
		let it=month[date]
		for( let n in it )
		{
			if( ! year[date_year]    ) { year[date_year]={} }
			if( ! year[date_year][n] ) { year[date_year][n]=[0,0] } // bucket
			year[date_year][n][0]+=it[n]
			year[date_year][n][1]+=1
		}
	}
	for( let date in year )
	{
		let it=year[date]
		for( let n in it )
		{
			if(!dump[date]){dump[date]={}}
			dump[date][n]=it[n][0]/it[n][1] // average of all samples
		}
	}


	for( let date in dump )
	{
		dump[date].USD=1 // USD always converts to 1
	}


	let data = fs.readFileSync(__dirname+"/../failsafe/year.csv",{encoding:"utf8"})
	let lines = await csvparse( data )
	for( let line of lines )
	{
		let date=line.year
		for( let n in line )
		{
			if(n!="year")
			{
				let value=parseFloat(line[n])
				if(!isNaN(value))
				{
					if( (!dump[date]) || (!dump[date][n]) )
					{
						if(!dump[date]){dump[date]={}}
						dump[date][n]=value
					}
				}
			}
		}
	}



console.log("updating usd_to_xxx_by_year")

	data_files.update_json(path.join(dir,"usd_to_xxx_by_year.json"),dump,data_files.merge_by_date)

}
