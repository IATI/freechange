// Licensed under the MIT license whose full text can be found at http://opensource.org/licenses/MIT

// Reading, merging and writing the JSON data files in a data folder.
// Each file maps a date to an object of currency -> value.

let data_files=exports

const fs=require('fs')
const path=require('path')
const json_stringify=require('json-stable-stringify')


// Read a JSON data file, or return {} if it doesn't exist yet.
// Throws if the file exists but can't be read or isn't valid JSON.
data_files.read_json=function(filename)
{
	let text
	try
	{
		text=fs.readFileSync(filename,{encoding:"utf8"})
	}
	catch(e)
	{
		if(e.code=="ENOENT")
		{
			return {}
		}
		throw e
	}

	try
	{
		return JSON.parse(text)
	}
	catch(e)
	{
		throw new Error(`freechange: cannot parse ${filename}: ${e.message}`)
	}
}


// Write text to filename atomically. It is written to a temporary file in
// the same folder, then renamed over filename, so a run that stops part way
// never leaves a half-written file. Throws if either step fails, after
// removing the temporary file.
data_files.write_atomic=function(filename,text)
{
	let temp_filename=`${filename}.tmp-${process.pid}`
	try
	{
		fs.writeFileSync(temp_filename,text)
		fs.renameSync(temp_filename,filename)
	}
	catch(e)
	{
		fs.rmSync(temp_filename,{force:true})
		throw e
	}
}


// Write data to filename as JSON, atomically. Keys are sorted and indented by
// one space, so regenerated files give small diffs.
data_files.write_json=function(filename,data)
{
	data_files.write_atomic(filename,json_stringify(data,{ space: ' ' })+"\n")
}


// Copy each of filenames that dir lacks from from_dir, atomically. Files dir
// already has are left alone, and files from_dir lacks are skipped.
// Returns the names copied.
data_files.copy_missing=function(dir,from_dir,filenames)
{
	let copied=[]
	for( let name of filenames )
	{
		let filename=path.join(dir,name)
		let source=path.join(from_dir,name)
		if( !fs.existsSync(filename) && fs.existsSync(source) )
		{
			data_files.write_atomic(filename,fs.readFileSync(source))
			copied.push(name)
		}
	}
	return copied
}


// Return fresh plus every date from old that fresh doesn't have. A date in
// fresh replaces old's entry for that date entirely.
data_files.merge_by_date=function(fresh,old)
{
	return Object.assign({},old,fresh)
}


// Like merge_by_date, but for a date in both, currencies that fresh's entry
// lacks are kept from old's entry. For sources where one failed request can
// leave a date with only some of its currencies.
data_files.merge_by_currency=function(fresh,old)
{
	let merged=Object.assign({},old,fresh)
	for( let date in fresh )
	{
		if( old[date] )
		{
			merged[date]=Object.assign({},old[date],fresh[date])
		}
	}
	return merged
}


// Merge fresh into the data already in filename, using merge (merge_by_date
// or merge_by_currency), and write the result back atomically.
data_files.update_json=function(filename,fresh,merge)
{
	let old=data_files.read_json(filename)
	let merged=merge(fresh,old)
	data_files.write_json(filename,merged)
}
