-- Scorecard and photo updates from the overnight audit
begin;

update public.courses set
  holes = $j$[{"par": 4, "si": 10}, {"par": 4, "si": 6}, {"par": 4, "si": 16}, {"par": 4, "si": 8}, {"par": 5, "si": 2}, {"par": 4, "si": 12}, {"par": 4, "si": 4}, {"par": 3, "si": 14}, {"par": 4, "si": 18}, {"par": 4, "si": 15}, {"par": 3, "si": 7}, {"par": 4, "si": 3}, {"par": 4, "si": 11}, {"par": 5, "si": 1}, {"par": 4, "si": 9}, {"par": 4, "si": 13}, {"par": 4, "si": 5}, {"par": 4, "si": 17}]$j$::jsonb,
  tees = $j$[{"name": "Black", "yards": [367, 400, 366, 413, 519, 368, 359, 170, 349, 341, 173, 309, 414, 527, 415, 377, 449, 354], "total": 6670, "rating": 73.4, "slope": 136}, {"name": "Blue", "yards": [355, 385, 344, 402, 509, 358, 347, 157, 290, 310, 164, 299, 391, 514, 391, 346, 427, 366], "total": 6355, "rating": 71.8, "slope": 133}, {"name": "Green", "yards": [346, 368, 322, 397, 462, 324, 340, 143, 263, 296, 154, 299, 379, 492, 369, 327, 417, 346], "total": 6044, "rating": 70.2, "slope": 127}]$j$::jsonb,
  default_tee = 'Blue',
  photo = 'img/courses/st-andrews-old.jpg',
  photo_credit = $j${"author": "Eddy23", "license": "CC BY-SA 4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/", "title": "Swilcan Bridge at St. Andrews", "page": "https://commons.wikimedia.org/wiki/File:Swilcan_Bridge_at_St._Andrews.jpg", "source": "Wikimedia Commons", "note": "The Swilcan Bridge on the Old Course, a tighter crop of a high-resolution original."}$j$::jsonb,
  sources = $j$[{"label": "Official 2026 scorecard PDF (St Andrews Links)", "url": "https://assets-eu-01.kc-usercontent.com/faf6531c-2af4-0128-bed9-496b32f5822b/871d8536-7513-409e-8c38-11f7d4ecb2a4/Old%20Course%20Scorecard_2026.pdf"}, {"label": "St Andrews Links Old Course", "url": "https://standrews.com/golf/courses/old-course"}]$j$::jsonb,
  verification = $j${"par": true, "si": true, "tees": true}$j$::jsonb,
  verification_note = 'Official St Andrews Links Old Course scorecard, 2026 (Black/Blue/Green men''s card). Per-hole par, men''s stroke index, Blue yardages (6,355), and ratings were rechecked against that PDF. BlueGolf championship tees use a different SI and are not used here.'
where slug = 'st-andrews-old';


update public.courses set
  holes = $j$[{"par": 4, "si": 7}, {"par": 4, "si": 3}, {"par": 3, "si": 9}, {"par": 4, "si": 1}, {"par": 4, "si": 11}, {"par": 3, "si": 17}, {"par": 5, "si": 15}, {"par": 4, "si": 13}, {"par": 4, "si": 5}, {"par": 4, "si": 6}, {"par": 4, "si": 10}, {"par": 3, "si": 12}, {"par": 4, "si": 2}, {"par": 4, "si": 16}, {"par": 5, "si": 14}, {"par": 4, "si": 8}, {"par": 3, "si": 18}, {"par": 4, "si": 4}]$j$::jsonb,
  tees = $j$[{"name": "Blue", "yards": [410, 380, 204, 422, 388, 165, 549, 351, 437, 419, 418, 208, 392, 409, 539, 403, 175, 438], "total": 6707}, {"name": "White", "yards": [392, 372, 190, 408, 365, 156, 521, 331, 405, 391, 399, 191, 381, 360, 529, 375, 161, 425], "total": 6352}, {"name": "Green", "yards": [376, 348, 175, 385, 356, 137, 480, 309, 394, 376, 355, 179, 362, 349, 512, 364, 139, 401], "total": 5997}, {"name": "Black", "yards": [364, 303, 163, 344, 335, 122, 449, 296, 345, 314, 338, 160, 269, 310, 469, 347, 122, 381], "total": 5431}, {"name": "Gold", "yards": [340, 286, 140, 336, 290, 103, 413, 263, 330, 268, 276, 136, 251, 305, 406, 260, 105, 341], "total": 4849}]$j$::jsonb,
  default_tee = 'Blue',
  photo = 'img/courses/sea-island-seaside.jpg',
  photo_credit = $j${"author": "Sea Island Resort", "license": "All rights reserved; used with credit for this private league", "licenseUrl": null, "title": "Seaside Course aerial overview", "page": "https://www.seaisland.com/golf/courses/seaside/", "source": "Sea Island Resort", "note": "Official aerial of the Seaside course, marsh bridges, and the coast."}$j$::jsonb,
  sources = $j$[{"label": "Sea Island Resort — Seaside hole list (par and yardages)", "url": "https://www.seaisland.com/golf/courses/seaside/"}, {"label": "GolfPass Seaside scorecard (stroke index)", "url": "https://www.golfpass.com/travel-advisor/courses/414-seaside-at-sea-island-golf-club/scorecard-and-layout"}]$j$::jsonb,
  verification = $j${"par": true, "si": false, "tees": true}$j$::jsonb,
  verification_note = 'Hole pars and per-hole yardages are from the official Sea Island Seaside hole guide. Front nine is par 35, not 36; official Blue totals 6,707 yards. Stroke index is from GolfPass; Par The Course publishes a different SI (hole 4 is SI 1 on both, but other holes disagree). Published rating/slope tables do not match these official yardage totals, so ratings are omitted. Confirm SI and the Trackman tee on Trackman.'
where slug = 'sea-island-seaside';


update public.courses set
  holes = $j$[{"par": 4, "si": 13}, {"par": 5, "si": 9}, {"par": 3, "si": 11}, {"par": 4, "si": 15}, {"par": 4, "si": 3}, {"par": 4, "si": 1}, {"par": 5, "si": 5}, {"par": 3, "si": 17}, {"par": 4, "si": 7}, {"par": 5, "si": 6}, {"par": 3, "si": 16}, {"par": 4, "si": 2}, {"par": 4, "si": 14}, {"par": 3, "si": 18}, {"par": 4, "si": 10}, {"par": 4, "si": 4}, {"par": 4, "si": 8}, {"par": 5, "si": 12}]$j$::jsonb,
  tees = $j$[{"name": "Gold", "yards": [491, 526, 204, 365, 450, 490, 583, 185, 411, 582, 211, 486, 356, 251, 435, 512, 464, 573], "total": 7575, "rating": 78.5, "slope": 155}, {"name": "Black", "yards": [413, 500, 195, 344, 407, 472, 502, 174, 406, 547, 201, 446, 342, 208, 405, 442, 430, 525], "total": 6959, "rating": 75.6, "slope": 151}, {"name": "Green", "yards": [375, 468, 170, 316, 392, 448, 497, 156, 384, 508, 189, 420, 317, 161, 380, 393, 385, 477], "total": 6436, "rating": 73.1, "slope": 145}, {"name": "Blue/Green Combo", "yards": [375, 468, 156, 316, 371, 420, 483, 145, 288, 508, 162, 383, 317, 148, 380, 345, 356, 431], "total": 6052, "rating": 71.3, "slope": 138}, {"name": "Blue", "yards": [337, 449, 156, 294, 371, 420, 483, 145, 288, 467, 162, 383, 280, 148, 336, 345, 356, 431], "total": 5851, "rating": 70.5, "slope": 134}, {"name": "Silver", "yards": [309, 410, 112, 202, 305, 336, 459, 127, 288, 409, 147, 327, 210, 134, 290, 314, 280, 393], "total": 5052, "rating": 66.5, "slope": 126}]$j$::jsonb,
  default_tee = 'Green',
  photo = 'img/courses/valhalla.jpg',
  photo_credit = $j${"author": "Trackman", "license": "All rights reserved; used with credit for this private league", "licenseUrl": null, "title": "Valhalla Golf Club (Trackman render)", "page": "https://www.trackman.com/blog/must-play-courses-ryder-cup-edition", "source": "Trackman", "note": "Trackman Visual Golf render of Valhalla, looking toward the clubhouse."}$j$::jsonb,
  sources = $j$[{"label": "Valhalla Golf Club hole guide", "url": "https://www.valhallagolfclub.com/golf"}, {"label": "USGA National Course Rating Database", "url": "https://ncrdb.usga.org/courseTeeInfo?CourseID=11595"}, {"label": "BlueGolf Valhalla detailed scorecard", "url": "https://course.bluegolf.com/bluegolf/course/course/valhallagcky/detailedscorecard.htm"}, {"label": "GolfPass Valhalla scorecard (SI and par)", "url": "https://www.golfpass.com/travel-advisor/courses/6697-valhalla-golf-club/scorecard-and-layout"}]$j$::jsonb,
  verification = $j${"par": true, "si": true, "tees": true}$j$::jsonb,
  verification_note = 'Pars match the club''s hole descriptions (hole 2 is a par 5) and agree with GolfPass, BlueGolf, and Ariad. Men''s stroke index is the same on GolfPass, BlueGolf, and Ariad. Tee yardages and ratings are from BlueGolf''s detailed card and the USGA National Course Rating Database (Green 6,436, 73.1/145), not the older GolfPass totals.'
where slug = 'valhalla';


update public.courses set
  holes = $j$[{"par": 4, "si": 11}, {"par": 4, "si": 3}, {"par": 5, "si": 7}, {"par": 4, "si": 13}, {"par": 3, "si": 17}, {"par": 5, "si": 1}, {"par": 3, "si": 15}, {"par": 4, "si": 9}, {"par": 4, "si": 5}, {"par": 5, "si": 6}, {"par": 4, "si": 4}, {"par": 4, "si": 8}, {"par": 4, "si": 12}, {"par": 4, "si": 10}, {"par": 3, "si": 18}, {"par": 4, "si": 14}, {"par": 3, "si": 16}, {"par": 5, "si": 2}]$j$::jsonb,
  tees = $j$[{"name": "Bear", "yards": [365, 436, 538, 392, 171, 487, 225, 427, 403, 544, 449, 440, 389, 462, 178, 444, 173, 558], "total": 7081, "rating": 75.4, "slope": 144}, {"name": "Tee 1", "yards": [360, 416, 516, 355, 152, 478, 205, 400, 385, 526, 424, 410, 369, 425, 170, 420, 154, 547], "total": 6712, "rating": 73.6, "slope": 142}, {"name": "Tee 2", "yards": [346, 391, 491, 330, 137, 466, 185, 385, 361, 509, 399, 390, 335, 405, 158, 399, 137, 524], "total": 6348, "rating": 71.9, "slope": 136}, {"name": "Tee 3", "yards": [339, 357, 478, 315, 120, 450, 169, 374, 340, 477, 344, 379, 320, 392, 137, 361, 130, 506], "total": 5988, "rating": 70.3, "slope": 133}, {"name": "Tee 4", "yards": [311, 351, 427, 313, 91, 377, 144, 333, 311, 416, 258, 295, 288, 355, 113, 335, 106, 456], "total": 5280, "rating": 67.0, "slope": 125}, {"name": "Tee 5", "yards": [304, 301, 421, 285, 87, 373, 136, 288, 307, 411, 254, 291, 283, 347, 105, 333, 86, 449], "total": 5061, "rating": 66.0, "slope": 123}]$j$::jsonb,
  default_tee = 'Tee 2',
  photo = 'img/courses/pga-national-champion.jpg',
  photo_credit = $j${"author": "PGA National Resort", "license": "All rights reserved; used with credit for this private league", "licenseUrl": null, "title": "The Champion Course aerial", "page": "https://www.pgaresort.com/golf/courses/champion", "source": "PGA National Resort", "note": "Official aerial of the Champion Course and its water holes."}$j$::jsonb,
  sources = $j$[{"label": "PGA National Resort — The Champion", "url": "https://www.pgaresort.com/golf/courses/champion"}, {"label": "GolfPass Champion scorecard", "url": "https://www.golfpass.com/travel-advisor/courses/15478-pga-national-resort-champion-course/scorecard-and-layout"}]$j$::jsonb,
  verification = $j${"par": true, "si": true, "tees": true}$j$::jsonb,
  verification_note = 'Official resort card is par 72. Tee 2 is 6,348 yards, 71.9/136, matching the official PGA National totals, GolfPass, and BlueGolf hole-by-hole. The PGA Tour / Cognizant setup is sometimes par 71 (hole 6 as a par 4); the league uses the regular resort card.'
where slug = 'pga-national-champion';


update public.courses set
  holes = $j$[{"par": 4, "si": 13}, {"par": 4, "si": 5}, {"par": 4, "si": 9}, {"par": 3, "si": 17}, {"par": 5, "si": 1}, {"par": 4, "si": 7}, {"par": 5, "si": 3}, {"par": 3, "si": 15}, {"par": 4, "si": 11}, {"par": 4, "si": 6}, {"par": 5, "si": 2}, {"par": 3, "si": 16}, {"par": 4, "si": 14}, {"par": 4, "si": 12}, {"par": 5, "si": 4}, {"par": 3, "si": 18}, {"par": 4, "si": 10}, {"par": 4, "si": 8}]$j$::jsonb,
  tees = $j$[{"name": "Memorial", "yards": [490, 459, 392, 210, 547, 455, 582, 200, 417, 472, 588, 180, 455, 360, 561, 218, 503, 480], "total": 7569, "rating": 77.4, "slope": 155}, {"name": "Blue", "yards": [432, 406, 370, 182, 522, 403, 557, 180, 384, 413, 532, 170, 405, 337, 528, 184, 421, 435], "total": 6861, "rating": 74.2, "slope": 151}, {"name": "White", "yards": [400, 391, 370, 170, 497, 381, 523, 155, 370, 403, 494, 150, 370, 322, 493, 155, 383, 403], "total": 6430, "rating": 72.1, "slope": 144}, {"name": "Green", "yards": [361, 355, 324, 140, 470, 347, 515, 135, 308, 370, 471, 125, 360, 322, 476, 140, 383, 380], "total": 5982, "rating": 70.3, "slope": 138}, {"name": "Red", "yards": [315, 309, 270, 132, 421, 328, 492, 118, 308, 370, 427, 97, 324, 258, 400, 97, 340, 335], "total": 5341, "rating": 66.6, "slope": 132}]$j$::jsonb,
  default_tee = 'White',
  photo = 'img/courses/muirfield-village.jpg',
  photo_credit = $j${"author": "The Memorial Tournament", "license": "All rights reserved; used with credit for this private league", "licenseUrl": null, "title": "Muirfield Village Golf Club", "page": "https://www.thememorialtournament.com/", "source": "The Memorial Tournament presented by Workday", "note": "Course view of the creek hole at Muirfield Village, from Memorial Tournament photography."}$j$::jsonb,
  sources = $j$[{"label": "Official 2025 Memorial Tournament scorecard (pars)", "url": "https://pgatourmedia.pgatourhq.com/static-assets/page/files/tours/2025/pgatour/thememorialtournamentpresentedbyworkday/scorecards/Scorecard.pdf"}, {"label": "GolfPass Muirfield Village scorecard", "url": "https://www.golfpass.com/travel-advisor/courses/15007-muirfield-village-golf-club/scorecard-and-layout"}]$j$::jsonb,
  verification = $j${"par": true, "si": true, "tees": true}$j$::jsonb,
  verification_note = 'Hole pars match the official 2025 Memorial Tournament scorecard. Men''s SI and White tee yardages (6,430, 72.1/144) agree on GolfPass and BlueGolf. Wikipedia lists a different SI; the league uses the two agreeing scorecard databases. Confirm SI on Trackman.'
where slug = 'muirfield-village';


update public.courses set
  holes = $j$[{"par": 4, "si": 5}, {"par": 4, "si": 13}, {"par": 5, "si": 15}, {"par": 4, "si": 1}, {"par": 3, "si": 9}, {"par": 4, "si": 17}, {"par": 4, "si": 3}, {"par": 4, "si": 11}, {"par": 4, "si": 7}, {"par": 3, "si": 6}, {"par": 3, "si": 14}, {"par": 5, "si": 12}, {"par": 4, "si": 2}, {"par": 3, "si": 18}, {"par": 5, "si": 16}, {"par": 4, "si": 10}, {"par": 3, "si": 8}, {"par": 5, "si": 4}]$j$::jsonb,
  tees = $j$[{"name": "Black", "yards": [370, 368, 499, 463, 199, 316, 464, 400, 406, 206, 148, 529, 444, 145, 539, 338, 208, 591], "total": 6633, "rating": 73.2, "slope": 143}, {"name": "Gold", "yards": [287, 335, 476, 410, 163, 288, 377, 349, 356, 149, 114, 476, 371, 119, 492, 301, 164, 548], "total": 5775, "rating": 68.9, "slope": 131}, {"name": "Green (Ladies)", "yards": [304, 335, 476, 449, 181, 288, 436, 369, 379, 163, 131, 507, 390, 128, 504, 338, 189, 575], "total": 6142, "rating": 76.1, "slope": 145}]$j$::jsonb,
  default_tee = 'Black',
  photo = 'img/courses/pacific-dunes.jpg',
  photo_credit = $j${"author": "Bandon Dunes Golf Resort", "license": "All rights reserved; used with credit for this private league", "licenseUrl": null, "title": "Pacific Dunes course preview", "page": "https://bandondunesgolf.com/golf/golf-courses/pacific-dunes-golf-course/", "source": "Bandon Dunes Golf Resort", "note": "Official high view of Pacific Dunes greens, bunkers, dunes, and the Oregon coast."}$j$::jsonb,
  sources = $j$[{"label": "Bandon Dunes — Pacific Dunes", "url": "https://bandondunesgolf.com/golf/golf-courses/pacific-dunes-golf-course/"}, {"label": "Golf Handicapp Pacific Dunes scorecard", "url": "https://www.golfhandicapp.com/courses/bandon-dunes-pacific-dunes"}]$j$::jsonb,
  verification = $j${"par": true, "si": false, "tees": true}$j$::jsonb,
  verification_note = 'Pars (36–35, par 71) and Black tee yardages (6,633) match the official Bandon hole guide and Golf Handicapp. SI is from Golf Handicapp (SI 1 = 4th). Another map source has been reported to put SI 1 on a different hole (4 vs 7). Confirm stroke index on Trackman. No men''s tee sits inside 6,200–6,600; Black is the closest.'
where slug = 'pacific-dunes';


update public.courses set
  holes = $j$[{"par": 4, "si": 1}, {"par": 5, "si": 3}, {"par": 4, "si": 5}, {"par": 4, "si": 7}, {"par": 3, "si": 9}, {"par": 4, "si": 11}, {"par": 3, "si": 13}, {"par": 4, "si": 15}, {"par": 4, "si": 17}, {"par": 4, "si": 2}, {"par": 4, "si": 4}, {"par": 4, "si": 6}, {"par": 4, "si": 8}, {"par": 5, "si": 10}, {"par": 4, "si": 12}, {"par": 3, "si": 14}, {"par": 5, "si": 16}, {"par": 4, "si": 18}]$j$::jsonb,
  tees = $j$[{"name": "Blue", "yards": [429, 491, 333, 440, 176, 428, 148, 317, 455, 476, 439, 433, 354, 504, 383, 201, 568, 432], "total": 7007, "rating": 74, "slope": 132}, {"name": "White", "yards": [411, 447, 325, 432, 164, 409, 133, 307, 448, 467, 434, 424, 339, 504, 373, 190, 529, 421], "total": 6757, "rating": 73.2, "slope": 131}, {"name": "Red", "yards": [361, 417, 310, 405, 142, 369, 126, 257, 406, 456, 417, 388, 312, 403, 346, 175, 463, 400], "total": 6153}]$j$::jsonb,
  default_tee = 'White',
  photo = 'img/courses/royal-melbourne-composite.jpg',
  photo_credit = $j${"author": "William Watt / The Royal Melbourne Golf Club", "license": "All rights reserved; used with credit for this private league", "licenseUrl": null, "title": "Royal Melbourne West / Composite holes", "page": "https://www.royalmelbourne.com.au/courses/the-composite-course/", "source": "The Royal Melbourne Golf Club", "note": "Official high view of the course looking toward the coast, photographed by William Watt."}$j$::jsonb,
  sources = $j$[{"label": "Royal Melbourne — The Composite Course (official hole yardages)", "url": "https://www.royalmelbourne.com.au/courses/the-composite-course/"}, {"label": "Official men's Composite handicap chart (par 72, Blue 74/132)", "url": "https://www.royalmelbourne.com.au/wp-content/uploads/2026/02/Daily-Handicap-Charts-Mens-Composite-Course.pdf"}, {"label": "Golf Improvement Composite scorecard (White yards and hole pars)", "url": "https://golfimprovement.ai/course/12022-royal-melbourne-gc-composite-course"}]$j$::jsonb,
  verification = $j${"par": true, "si": false, "tees": true}$j$::jsonb,
  verification_note = 'Par is 72 (35–37), with hole 2 a par 5, matching the official men''s Composite handicap chart (Par 72) and two third-party cards. An earlier third-party card that showed par 71 had used meters as yards and is not used. Blue yardages are from the official Composite hole pages (7,007 yards; official Blue rating 74 / slope 132). White 6,757 is from a USGA/GA listing, not the official hole pages. Stroke index is still unconfirmed: the only published SI found was an odd-front/even-back pattern on that same incorrect third-party card. Confirm SI and the Trackman tee name on Trackman before locking the week.'
where slug = 'royal-melbourne-composite';


update public.courses set
  holes = $j$[{"par": 4, "si": 8}, {"par": 4, "si": 16}, {"par": 3, "si": 18}, {"par": 5, "si": 2}, {"par": 4, "si": 4}, {"par": 4, "si": 10}, {"par": 5, "si": 6}, {"par": 3, "si": 14}, {"par": 4, "si": 12}, {"par": 4, "si": 9}, {"par": 4, "si": 11}, {"par": 4, "si": 7}, {"par": 5, "si": 3}, {"par": 3, "si": 17}, {"par": 4, "si": 1}, {"par": 4, "si": 5}, {"par": 3, "si": 13}, {"par": 4, "si": 15}]$j$::jsonb,
  tees = $j$[{"name": "Blue", "yards": [430, 389, 230, 517, 478, 408, 553, 210, 460, 502, 435, 501, 608, 158, 478, 490, 207, 411], "total": 7465, "rating": 77.5, "slope": 155}, {"name": "White", "yards": [429, 354, 158, 461, 423, 386, 525, 191, 385, 434, 421, 432, 543, 149, 430, 457, 195, 365], "total": 6738, "rating": 74.2, "slope": 148}, {"name": "Yellow", "yards": [426, 346, 128, 438, 401, 376, 489, 152, 293, 377, 412, 403, 472, 136, 417, 431, 178, 345], "total": 6220, "rating": 71.4, "slope": 144}]$j$::jsonb,
  default_tee = 'Yellow',
  photo = 'img/courses/bethpage-black.jpg',
  photo_credit = $j${"author": "E S Lee", "license": "CC BY 2.0", "licenseUrl": "https://creativecommons.org/licenses/by/2.0/", "title": "Bethpage Black Course warning sign", "page": "https://commons.wikimedia.org/wiki/File:Bethpage_Black_Course_warning_sign.jpg", "source": "Wikimedia Commons", "note": "The famous warning sign at the first tee of Bethpage Black."}$j$::jsonb,
  sources = $j$[{"label": "USGA National Course Rating Database (par 71)", "url": "https://ncrdb.usga.org/courseTeeInfo?CourseID=14914"}, {"label": "BlueGolf Bethpage Black detailed scorecard", "url": "https://course.bluegolf.com/bluegolf/course/course/bethpageblack/detailedscorecard.htm"}, {"label": "GolfPass Bethpage Black (SI differs)", "url": "https://www.golfpass.com/travel-advisor/courses/16929-black-at-bethpage-state-park-golf-course/scorecard-and-layout"}]$j$::jsonb,
  verification = $j${"par": true, "si": false, "tees": true}$j$::jsonb,
  verification_note = 'Par 71 (36–35) is consistent across the USGA NCRDB and published cards. Yellow / Forward totals of 6,220 yards and 71.4/144 agree. Stroke index is flagged: BlueGolf''s actual scorecard (SI 1 = 15th) disagrees with GolfPass (SI 1 = 4th). The league still stores the BlueGolf card. Confirm SI on Trackman. Back nine is par 35.'
where slug = 'bethpage-black';


update public.courses set
  holes = $j$[{"par": 4, "si": 11}, {"par": 4, "si": 5}, {"par": 4, "si": 3}, {"par": 3, "si": 15}, {"par": 4, "si": 17}, {"par": 3, "si": 7}, {"par": 5, "si": 13}, {"par": 4, "si": 9}, {"par": 5, "si": 1}, {"par": 4, "si": 8}, {"par": 3, "si": 14}, {"par": 5, "si": 16}, {"par": 4, "si": 4}, {"par": 4, "si": 12}, {"par": 4, "si": 18}, {"par": 3, "si": 6}, {"par": 4, "si": 10}, {"par": 5, "si": 2}]$j$::jsonb,
  tees = $j$[{"name": "Gold", "yards": [433, 459, 412, 177, 421, 218, 535, 472, 633, 399, 224, 621, 454, 439, 347, 157, 523, 585], "total": 7509}, {"name": "White", "yards": [376, 398, 392, 155, 372, 183, 501, 412, 568, 375, 151, 492, 403, 377, 277, 155, 393, 525], "total": 6505}, {"name": "Green", "yards": [341, 343, 361, 135, 335, 155, 465, 357, 535, 347, 139, 455, 375, 329, 258, 129, 349, 452], "total": 5860}, {"name": "Red", "yards": [294, 320, 322, 91, 292, 120, 424, 313, 446, 292, 132, 402, 324, 295, 234, 102, 309, 408], "total": 5120}]$j$::jsonb,
  default_tee = 'White',
  photo = 'img/courses/adare-manor.jpg',
  photo_credit = $j${"author": "Adare Manor", "license": "All rights reserved; used with credit for this private league", "licenseUrl": null, "title": "Aerial view of Adare Manor and the golf course", "page": "https://www.adaremanor.com/golf/our-course/", "source": "Adare Manor", "note": "Official aerial of the manor house, the River Maigue, and the surrounding holes."}$j$::jsonb,
  sources = $j$[{"label": "Adare Manor — Course information", "url": "https://www.adaremanor.com/golf/our-course/course-information/"}, {"label": "GolfPass Adare Manor scorecard", "url": "https://www.golfpass.com/travel-advisor/courses/25903-the-golf-course-at-adare-manor/scorecard-and-layout"}, {"label": "Fairway Buds scorecard (par and SI, agrees with GolfPass)", "url": "https://fairwaybuds.com/courses/the-golf-course-at-adare-manor.html"}]$j$::jsonb,
  verification = $j${"par": true, "si": false, "tees": true}$j$::jsonb,
  verification_note = 'Official club site confirms a par-72 course and championship length of 7,509 yards, matching GolfPass Gold. Hole pars and stroke index agree on GolfPass and Fairway Buds; the club does not publish a public SI card. Per-hole White yardages (6,505) are from GolfPass. Confirm the Trackman card, especially stroke index.'
where slug = 'adare-manor';


update public.courses set
  holes = $j$[{"par": 4, "si": 16}, {"par": 4, "si": 7}, {"par": 4, "si": 11}, {"par": 5, "si": 4}, {"par": 3, "si": 14}, {"par": 5, "si": 2}, {"par": 4, "si": 9}, {"par": 3, "si": 18}, {"par": 4, "si": 5}, {"par": 4, "si": 10}, {"par": 4, "si": 1}, {"par": 4, "si": 6}, {"par": 4, "si": 12}, {"par": 3, "si": 15}, {"par": 4, "si": 3}, {"par": 5, "si": 8}, {"par": 3, "si": 13}, {"par": 4, "si": 17}]$j$::jsonb,
  tees = $j$[{"name": "Black", "yards": [370, 391, 379, 599, 220, 623, 403, 123, 440, 452, 498, 451, 473, 200, 502, 572, 242, 464], "total": 7402, "rating": 76.9, "slope": 147}, {"name": "Blue", "yards": [370, 391, 379, 555, 210, 601, 403, 123, 422, 452, 483, 451, 473, 178, 502, 572, 218, 464], "total": 7247, "rating": 76.2, "slope": 145}, {"name": "White", "yards": [357, 381, 371, 522, 194, 544, 381, 123, 387, 385, 421, 420, 411, 175, 436, 533, 210, 374], "total": 6625, "rating": 73.4, "slope": 140}, {"name": "Yellow", "yards": [348, 346, 366, 476, 183, 518, 371, 114, 375, 367, 375, 377, 382, 167, 402, 504, 167, 344], "total": 6182, "rating": 71.5, "slope": 136}, {"name": "Green", "yards": [346, 345, 360, 476, 134, 466, 252, 118, 370, 302, 375, 368, 377, 132, 325, 495, 166, 331], "total": 5738, "rating": 69.3, "slope": 132}]$j$::jsonb,
  default_tee = 'White',
  photo = 'img/courses/royal-troon.jpg',
  photo_credit = $j${"author": "Royal Troon Golf Club", "license": "All rights reserved; used with credit for this private league", "licenseUrl": null, "title": "The Postage Stamp, hole 8", "page": "https://www.royaltroon.co.uk/", "source": "Royal Troon Golf Club", "note": "Official photograph of the Postage Stamp, the signature par-3 eighth hole."}$j$::jsonb,
  sources = $j$[{"label": "Official Old Course summer men's scorecard (March 2026 PDF)", "url": "https://www.royaltroon.co.uk/wp-content/uploads/2026/10/Old-Course-Summer-Men-Revised-March-2026.pdf"}, {"label": "Royal Troon scorecards", "url": "https://www.royaltroon.co.uk/scorecards/"}]$j$::jsonb,
  verification = $j${"par": true, "si": true, "tees": true}$j$::jsonb,
  verification_note = 'Official Royal Troon Old Course men''s summer scorecard, revised March 2026. Per-hole par, stroke index, White yardages (6,625), and ratings (White 73.4/140) were rechecked against that PDF. Back nine is par 35.'
where slug = 'royal-troon';


update public.courses set
  holes = $j$[{"par": 5, "si": 9}, {"par": 4, "si": 5}, {"par": 5, "si": 17}, {"par": 3, "si": 11}, {"par": 4, "si": 7}, {"par": 4, "si": 1}, {"par": 4, "si": 13}, {"par": 3, "si": 15}, {"par": 4, "si": 3}, {"par": 4, "si": 8}, {"par": 4, "si": 12}, {"par": 4, "si": 4}, {"par": 3, "si": 10}, {"par": 5, "si": 2}, {"par": 4, "si": 14}, {"par": 4, "si": 6}, {"par": 3, "si": 18}, {"par": 5, "si": 16}]$j$::jsonb,
  tees = $j$[{"name": "PGA Championship", "yards": [633, 463, 609, 235, 500, 534, 345, 179, 482, 488, 413, 488, 269, 600, 358, 544, 144, 576], "total": 7860}, {"name": "I", "yards": [601, 430, 590, 215, 479, 510, 334, 166, 462, 480, 392, 470, 231, 571, 320, 520, 139, 557], "total": 7467}, {"name": "II", "yards": [580, 406, 560, 190, 458, 472, 312, 157, 440, 470, 376, 436, 210, 539, 300, 497, 126, 537], "total": 7066}, {"name": "III", "yards": [537, 368, 522, 156, 416, 435, 290, 142, 418, 440, 347, 395, 185, 525, 280, 464, 113, 510], "total": 6543}, {"name": "IV", "yards": [516, 317, 370, 140, 395, 327, 270, 90, 400, 350, 328, 353, 157, 500, 275, 350, 92, 480], "total": 5710}, {"name": "V", "yards": [354, 277, 354, 111, 315, 306, 212, 61, 273, 330, 280, 332, 83, 410, 242, 322, 78, 450], "total": 4790}]$j$::jsonb,
  default_tee = 'III',
  photo = 'img/courses/fields-ranch-east.jpg',
  photo_credit = $j${"author": "PGA Frisco / Fields Ranch", "license": "All rights reserved; used with credit for this private league", "licenseUrl": null, "title": "Fields Ranch East aerial", "page": "https://www.pgafrisco.com/golf/courses-programs/fields-ranch-east-west/", "source": "PGA Frisco", "note": "Official sunset aerial of Fields Ranch East."}$j$::jsonb,
  sources = $j$[{"label": "Fields Ranch golf", "url": "https://fieldsranch.com/golf"}, {"label": "GolfPass Fields Ranch East scorecard", "url": "https://www.golfpass.com/travel-advisor/courses/43395-fields-ranch-golf-east-golf-course/scorecard-and-layout"}]$j$::jsonb,
  verification = $j${"par": true, "si": true, "tees": true}$j$::jsonb,
  verification_note = 'Official club site confirms par 72. Hole pars, stroke index, and Tee III yardages (6,543) are from the GolfPass Fields Ranch East scorecard and were rechecked against that card. A second full hole-by-hole source was not published by the club. Confirm on Trackman if anything differs.'
where slug = 'fields-ranch-east';


update public.courses set
  holes = $j$[{"par": 4, "si": 11}, {"par": 4, "si": 3}, {"par": 4, "si": 9}, {"par": 4, "si": 1}, {"par": 5, "si": 15}, {"par": 3, "si": 5}, {"par": 4, "si": 7}, {"par": 5, "si": 17}, {"par": 3, "si": 13}, {"par": 5, "si": 18}, {"par": 4, "si": 8}, {"par": 4, "si": 10}, {"par": 4, "si": 6}, {"par": 4, "si": 2}, {"par": 3, "si": 12}, {"par": 5, "si": 16}, {"par": 3, "si": 14}, {"par": 4, "si": 4}]$j$::jsonb,
  tees = $j$[{"name": "Blue", "yards": [393, 439, 350, 474, 508, 203, 393, 469, 174, 580, 455, 419, 375, 433, 183, 513, 185, 415], "total": 6961, "rating": 73.7, "slope": 133}, {"name": "White", "yards": [376, 411, 330, 434, 462, 178, 385, 440, 148, 455, 375, 360, 358, 419, 170, 478, 162, 366], "total": 6307, "rating": 70.7, "slope": 126}, {"name": "Green", "yards": [366, 390, 309, 326, 432, 170, 313, 419, 140, 438, 358, 336, 327, 347, 153, 437, 152, 358], "total": 5771, "rating": 68.0, "slope": 123}, {"name": "Red", "yards": [340, 342, 283, 316, 417, 116, 306, 400, 124, 421, 320, 293, 278, 337, 124, 411, 145, 329], "total": 5302, "rating": 65.5, "slope": 117}]$j$::jsonb,
  default_tee = 'White',
  photo = 'img/courses/pinehurst-no-2.jpg',
  photo_credit = $j${"author": "Pinehurst Resort", "license": "All rights reserved; used with credit for this private league", "licenseUrl": null, "title": "Pinehurst No. 2, hole 9", "page": "https://www.pinehurst.com/golf/courses/no-2/", "source": "Pinehurst Resort", "note": "Official photograph of a No. 2 green and its waste-area surrounds."}$j$::jsonb,
  sources = $j$[{"label": "Official Pinehurst No. 2 course page", "url": "https://www.pinehurst.com/golf/courses/no-2/"}, {"label": "Official 2026 No. 2 scorecard PDF", "url": "https://www.pinehurst.com/wp-content/uploads/2025/10/Scorecard_No2_yardage26-1.pdf"}]$j$::jsonb,
  verification = $j${"par": true, "si": true, "tees": true}$j$::jsonb,
  verification_note = 'Official Pinehurst No. 2 2026 scorecard PDF. Regular tees are par 72 (holes 8 and 16 are par 5s); U.S. Open tees are par 70 and are not used. White yardages (6,307), men''s stroke index, and par were rechecked against that PDF.'
where slug = 'pinehurst-no-2';


update public.courses set
  holes = $j$[{"par": 4, "si": 5}, {"par": 4, "si": 9}, {"par": 4, "si": 1}, {"par": 5, "si": 13}, {"par": 4, "si": 7}, {"par": 3, "si": 15}, {"par": 4, "si": 3}, {"par": 3, "si": 11}, {"par": 5, "si": 17}, {"par": 4, "si": 6}, {"par": 4, "si": 14}, {"par": 5, "si": 8}, {"par": 3, "si": 18}, {"par": 4, "si": 12}, {"par": 4, "si": 2}, {"par": 3, "si": 16}, {"par": 4, "si": 10}, {"par": 4, "si": 4}]$j$::jsonb,
  tees = $j$[{"name": "Championship", "yards": [482, 346, 467, 612, 410, 203, 487, 293, 475, 460, 398, 663, 186, 381, 509, 237, 317, 505], "total": 7431}, {"name": "Green", "yards": [465, 345, 460, 560, 405, 195, 435, 250, 475, 460, 380, 615, 175, 380, 485, 230, 315, 500], "total": 7130}, {"name": "Blue", "yards": [445, 335, 415, 535, 370, 180, 390, 225, 460, 445, 355, 590, 155, 360, 460, 210, 295, 450], "total": 6675}, {"name": "White", "yards": [420, 320, 380, 470, 350, 165, 370, 205, 440, 435, 315, 555, 140, 345, 430, 185, 270, 420], "total": 6215}, {"name": "Brown", "yards": [410, 315, 340, 465, 315, 150, 355, 170, 380, 390, 295, 540, 130, 280, 415, 140, 250, 365], "total": 5705}, {"name": "Gold", "yards": [375, 270, 340, 425, 275, 105, 270, 170, 380, 390, 270, 470, 130, 270, 345, 135, 240, 365], "total": 5225}]$j$::jsonb,
  default_tee = 'White',
  photo = 'img/courses/oakmont.jpg',
  photo_credit = $j${"author": "Designism", "license": "CC0", "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/", "title": "Oakmont, PA Aerial 20250420", "page": "https://commons.wikimedia.org/wiki/File:Oakmont,_PA_Aerial_20250420.jpg", "source": "Wikimedia Commons", "note": "High aerial of Oakmont Country Club, the turnpike, and the river. A close-up of the Church Pews bunker was not found on a usable license."}$j$::jsonb,
  sources = $j$[{"label": "GolfPass Oakmont scorecard", "url": "https://www.golfpass.com/travel-advisor/courses/15016-oakmont-country-club/scorecard-and-layout"}]$j$::jsonb,
  verification = $j${"par": true, "si": true, "tees": true}$j$::jsonb,
  verification_note = 'Member/published card is par 71 (36–35). U.S. Open setups are often par 70. Pars, SI, and White yardages (6,215) are from GolfPass. The private club does not publish a public official PDF. Confirm on Trackman.'
where slug = 'oakmont';


update public.courses set
  holes = $j$[{"par": 4, "si": 6}, {"par": 5, "si": 10}, {"par": 4, "si": 12}, {"par": 4, "si": 16}, {"par": 3, "si": 14}, {"par": 5, "si": 2}, {"par": 3, "si": 18}, {"par": 4, "si": 4}, {"par": 4, "si": 8}, {"par": 4, "si": 3}, {"par": 4, "si": 9}, {"par": 3, "si": 17}, {"par": 4, "si": 7}, {"par": 5, "si": 1}, {"par": 4, "si": 13}, {"par": 4, "si": 11}, {"par": 3, "si": 15}, {"par": 5, "si": 5}]$j$::jsonb,
  tees = $j$[{"name": "Blue", "yards": [378, 509, 397, 333, 189, 498, 107, 416, 483, 444, 370, 202, 401, 559, 393, 400, 182, 541], "total": 6802, "rating": 74.9, "slope": 144}, {"name": "Gold", "yards": [349, 491, 381, 308, 145, 490, 98, 388, 463, 428, 349, 187, 390, 545, 375, 378, 176, 531], "total": 6472, "rating": 73.4, "slope": 137}, {"name": "White", "yards": [337, 458, 340, 295, 134, 465, 94, 364, 436, 408, 338, 176, 370, 490, 338, 368, 166, 506], "total": 6083, "rating": 71.7, "slope": 135}, {"name": "Green", "yards": [328, 428, 291, 251, 125, 457, 90, 354, 362, 344, 303, 167, 302, 452, 330, 324, 148, 491], "total": 5547, "rating": 68.7, "slope": 126}, {"name": "Red", "yards": [310, 358, 285, 197, 111, 420, 87, 349, 350, 338, 298, 126, 295, 446, 247, 312, 142, 454], "total": 5125, "rating": 67.3, "slope": 124}]$j$::jsonb,
  default_tee = 'Gold',
  photo = 'img/courses/pebble-beach.jpg',
  photo_credit = $j${"author": "WilliamFMeyer", "license": "CC BY-SA 4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/", "title": "Pebble Beach Golf Links, 18th green", "page": "https://commons.wikimedia.org/wiki/File:Pebble_Beach_Golf_Links,_18th_green.jpg", "source": "Wikimedia Commons", "note": "The 18th hole and green at Pebble Beach, cropped to remove a lodge railing in the foreground."}$j$::jsonb,
  sources = $j$[{"label": "Official Pebble Beach Golf Links hole guide", "url": "https://www.pebblebeach.com/golf/pebble-beach-golf-links/"}, {"label": "GolfPass Pebble Beach scorecard", "url": "https://www.golfpass.com/travel-advisor/courses/15191-pebble-beach-golf-linkstm/scorecard-and-layout"}]$j$::jsonb,
  verification = $j${"par": true, "si": true, "tees": true}$j$::jsonb,
  verification_note = 'Hole pars match the official Pebble Beach Resorts hole guide (guest/resort par 72; hole 2 is a par 5). Men''s stroke index and Gold tee yardages (6,472, 73.4/137) agree on GolfPass and BlueGolf and were rechecked.'
where slug = 'pebble-beach';


update public.weeks w
set tee_name = 'White'
from public.courses c
where w.course_id = c.id
  and c.slug = 'royal-melbourne-composite'
  and coalesce(w.tee_name, '') is distinct from 'White';

commit;