/* Planned walks. Newest or soonest first is fine, the page shows them in this order.
 *
 * To add one, copy a line below and change it (or use planned-generator.html, which
 * writes the line for you). Keep a comma at the end of every line.
 * To remove one after you have walked it, delete its line.
 *
 * Fields:  title        the walk name
 *          place        optional, e.g. "Kilmarnock, East Ayrshire"
 *          description  a few sentences. A blank line needs \n\n. **bold** works.
 *          distance     miles          ascent, descent   feet
 *          gpx          optional, the file name in the planned-gpx folder, e.g. "kilmaurs-circular.gpx"
 */
const PLANNED = [
        { title:"Caprington - test walk", place:"Kilmarnock, East Ayrshire", description:"Walk round Caprington, Earlston and golf course", distance:4.64, ascent:170, descent:121, gpx:"Test Walk.gpx" },
      { title:"Round about Dunlop", place:"Dunlop, East Ayrshire", description:"Walk from Dunlop taking in Minnie Gemmell's walk, local woodland and The Wee Glen", distance:7.5, ascent:538, descent:436, gpx:"Round About Dunlop.gpx" },
    { title:"New Cumnock", place:"New Cumnock, East Ayrshire", description:"A gentle stroll along Afton Water from New Cumnock, taking in country lanes and back via Knockshinnoch Lagoons", distance:7.6, ascent:190, descent:190, gpx:"new cumnock.gpx" },
];
