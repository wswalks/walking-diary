/* ---------------------------------------------------------------
   YOUR WALK LIST. The home page is built from this file.
   Add one line per walk, in any order - the page sorts by date.

   date        : YYYY-MM-DD
   distance    : miles (change the unit in index.html if you prefer km)
   time        : hours and minutes, as text, e.g. "1h 45m"
   ascent      : feet (a number)
   descent     : feet (a number)
   rating      : whole number, e.g. 65
   ratingText  : e.g. "Easy", "Moderate", "Strenuous"
   file        : path to the walk's page
   --------------------------------------------------------------- */
const WALKS = [
  { date:"2026-12-12", title:"Ayr Beach to Doonfoot",  place:"Ayr, South Ayrshire",     distance:5.2, time:"1h 45m", ascent:394,  descent:380,  rating:65, ratingText:"Moderate", file:"walks/walk-001.html" },
  { date:"2026-12-15", title:"Culzean Castle Circuit", place:"Maybole, South Ayrshire", distance:7.8, time:"2h 50m", ascent:820,  descent:815,  rating:78, ratingText:"Strenuous", file:"walks/walk-002.html" },
  { date:"2026-12-17", title:"Belleisle Park Loop",    place:"Ayr, South Ayrshire",     distance:3.1, time:"1h 05m", ascent:110,  descent:105,  rating:30, ratingText:"Easy",     file:"walks/walk-003.html" }
];
