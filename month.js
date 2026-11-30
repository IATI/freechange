// Copyright (c) 2020 Kriss Blank
// Licensed under the MIT license whose full text can be found at http://opensource.org/licenses/MIT

// Converter using the bundled month and year data.

let converter=require("./js/create.js").create({
	month:require("./json/usd_to_xxx_by_month.json"),
	year:require("./json/usd_to_xxx_by_year.json"),
})

// Assigned one by one so that ESM code can import them by name.
exports.by_date=converter.by_date
exports.tables=converter.tables
