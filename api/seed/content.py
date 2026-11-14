"""Demo content for the seed. All people, clubs and stories are fictional."""

FOCUS_COUNTIES = {
    # fips: (club names)
    "06037": ["Westside Democrats", "San Fernando Valley Dems", "Long Beach Democratic Club", "East LA Progressives"],
    "06075": ["Mission District Democrats", "Sunset & Richmond Dems"],
    "06001": ["Oakland Democratic Club", "Fremont Area Democrats"],
    "06019": ["Fresno County Young Democrats", "Clovis Democratic Club", "West Fresno Farmworker Dems"],
    "06029": ["Bakersfield Democrats", "Delano Democratic Club"],
    "06023": ["Humboldt Democrats", "Arcata Progressive Club"],
    "06089": ["Redding Democratic Club"],
    "06073": ["San Diego Democratic Club", "Chula Vista Democrats"],
    "06067": ["Sacramento Metro Dems", "Elk Grove Democrats"],
    "06065": ["Riverside Democrats", "Coachella Valley Dems"],
    "06107": ["Visalia Democratic Club"],
    "06093": ["Siskiyou Democrats"],
}

CAUCUSES = [
    ("rural-caucus", "Rural Caucus", "For clubs and members in rural California — farms, forests and small towns.", "#0A1A4F"),
    ("labor-caucus", "Labor Caucus", "Working families, unions and workplace justice.", "#D22030"),
    ("veterans-caucus", "Veterans Caucus", "Veterans, military families and VA services.", "#1F3A93"),
    ("health-care-caucus", "Health Care Caucus", "Coverage, costs, rural hospitals and patient stories.", "#4D8DFF"),
]

CONDITION_REPORTS = [
    ("Rural clinic closing — nearest ER now {n} miles away", "Health care",
     "The only urgent care in {town} announced it closes at the end of the month. Patients will drive {n} miles "
     "to the nearest emergency room. Seniors without cars are the most affected. Several members said they're "
     "already skipping follow-up appointments.", "high"),
    ("Packing plant layoffs hit {town}", "Jobs & workforce",
     "Around {n} workers were laid off when the packing plant cut its second shift. Most are hourly workers with "
     "families. The county job center is overwhelmed and doesn't have Spanish-speaking staff on weekends.", "high"),
    ("Water rates up 40% after well failures", "Infrastructure",
     "The local water district raised rates after two wells failed. Residents on fixed incomes are struggling. "
     "The district says it needs state grant money to drill new wells but hasn't applied yet.", "medium"),
    ("School bus routes cut — kids walking on highway shoulder", "Schools",
     "The district cut three bus routes because it can't hire drivers. Students in {town} now walk along the "
     "highway shoulder to reach the school. Parents have asked for crossing guards and a safe route.", "critical"),
    ("Rents up again; families doubling up", "Housing",
     "Club members report rents rising another 12% this year. More families are doubling up or living in RVs. "
     "The waiting list for subsidised housing is over two years.", "high"),
    ("Main Street storefronts emptying out", "Local business",
     "Five small businesses on Main Street closed in the last six months. Owners blame online competition, "
     "rising insurance premiums and fewer customers since the mill closed.", "medium"),
    ("Broadband still unavailable outside town limits", "Infrastructure",
     "Households a few miles outside {town} still can't get broadband faster than 3 Mbps. Kids do homework in "
     "the library parking lot. The federal broadband money hasn't reached our area yet.", "medium"),
    ("Polling place moved without notice", "Voting rights",
     "The county moved the polling place for two precincts from the community center to a site {n} miles away. "
     "No notice was mailed. Many voters here don't drive.", "high"),
    ("Wildfire smoke — no clean-air shelters open", "Environment",
     "Smoke from the fire has made air quality hazardous for days, but no clean-air centers are open in town. "
     "Farmworkers are still working outdoors.", "critical"),
    ("Pharmacy desert after chain store closure", "Health care",
     "The only pharmacy in {town} closed. The nearest is {n} miles away. People on insulin and heart medication "
     "are worried about gaps.", "high"),
    ("Road washed out — repairs not scheduled", "Infrastructure",
     "Last winter's storms washed out the county road connecting the valley to town. The county says repairs "
     "aren't funded until 2028. Emergency vehicles take a 30-minute detour.", "high"),
    ("Teacher shortage: classes over 35 students", "Schools",
     "Our elementary school couldn't fill four teaching positions. Classes now have 35+ students and substitutes "
     "are covering long-term.", "medium"),
    ("Grocery prices — families cutting meals", "Economy",
     "Food bank visits are up {n}% from last year according to volunteers. Several members say they're cutting "
     "meals to make rent.", "medium"),
    ("New warehouse jobs, but wages below living wage", "Jobs & workforce",
     "The new distribution center opened with {n} jobs, but most pay just over minimum wage with unpredictable "
     "shifts. Workers are asking about organizing.", "low"),
    ("Small farms can't get crop insurance payouts", "Economy",
     "Members who farm say they're still waiting on disaster payments from last year's freeze. Some may not "
     "plant next season.", "high"),
]

IMPACT_STORIES = [
    ("My insurer denied my daughter's insulin pump", "insurer", "Health care",
     "After two years on the pump, our insurer suddenly called it 'not medically necessary.' We appealed three "
     "times. We're paying out of pocket and it's $600 a month. I'd testify about this if it helps."),
    ("Fired after asking for safety equipment", "employer", "Jobs & workforce",
     "I asked my supervisor for respirators during smoke days and was let go two weeks later. Many coworkers "
     "are afraid to speak up."),
    ("Surprise bill after ambulance ride", "medical_provider", "Health care",
     "The ambulance was out of network — I didn't get a choice. The bill was $3,400. I'm a retired teacher on a "
     "fixed income."),
    ("Expanded child tax credit kept us afloat — then it ended", "legislation", "Economy",
     "When the child tax credit was expanded we finally caught up on bills and bought school clothes. When it "
     "ended we went back to choosing which bill to pay."),
    ("Landlord refused repairs for eight months", "landlord", "Housing",
     "No heat all winter. The landlord said we could move out if we didn't like it. There's nowhere else to go "
     "in town."),
    ("VA appointment wait of four months", "agency", "Health care",
     "As a veteran I was told the next VA appointment for my knee is four months out, and the nearest clinic is "
     "a two-hour drive."),
    ("Lost my job when the plant moved overseas", "employer", "Jobs & workforce",
     "I worked at the plant for 22 years. They moved the line to Mexico and gave us two weeks' notice. Retraining "
     "programs are in the city and I can't afford the commute."),
    ("Medicaid paperwork nearly cost my mother her coverage", "agency", "Health care",
     "The renewal letter went to an old address. She almost lost coverage in the middle of cancer treatment."),
]

OPPOSITION = [
    ("Mailer claims Democrats want to 'take your water'", "mail", "Water District PAC", "rural homeowners",
     "Glossy mailer arrived in rural ZIP codes with misleading claims about water rights legislation.", False),
    ("Texts telling voters election is 'next Wednesday'", "text", "Unknown", "Spanish-speaking voters",
     "Several members got Spanish-language texts with the wrong election date. Screenshots attached in comments.",
     True),
    ("Facebook ads targeting young voters with false claims about student loans", "digital", "Unknown page",
     "voters 18-29", "Ads are running in our county saying loan forgiveness was a scam. Page was created last month.",
     False),
    ("Radio spot attacking Assembly candidate", "radio", "Taxpayers for Truth", "AM radio listeners",
     "Spot plays on local AM station during morning ag report. Claims are misleading about the farm bill vote.", False),
    ("Signs saying 'ID required to vote' near polling site", "signage", "Unknown", "all voters",
     "Hand-made signs posted near the polling place claiming photo ID is required. That's not California law.",
     True),
    ("Door-knockers giving out wrong polling locations", "in_person", "Unknown", "seniors",
     "Two people going door to door telling seniors their polling place changed. It didn't.", True),
    ("TV ad on 'crime wave' with out-of-state footage", "tv", "Safe Streets California", "suburban parents",
     "Footage in the ad is from another state. Local crime numbers are down this year.", False),
]

POSITION_PAPERS = [
    ("Rural Hospitals Are an Economic Lifeline", "Health care",
     "Every rural hospital closure removes the largest employer in many towns and adds hours to emergency care. "
     "We call for a state stabilisation fund and expanded telehealth reimbursement."),
    ("Bringing Manufacturing Back to the Valley", "Jobs & workforce",
     "Tax incentives should be tied to building and hiring here at home. We propose clawbacks for companies that "
     "offshore jobs after receiving public support."),
    ("Water Security for Small Communities", "Infrastructure",
     "Hundreds of small water systems are one well failure away from crisis. We propose technical assistance teams "
     "that help small districts apply for state and federal funds."),
    ("Housing Our Workforce", "Housing",
     "Teachers, nurses and farmworkers can't afford to live where they work. We support by-right workforce housing "
     "near job centres and an expanded farmworker housing program."),
]

RFIS = [
    ("How are tariffs affecting farms and small manufacturers in your county?", "Office of a Member of Congress",
     "We're preparing remarks on trade policy. Please share specific examples of input costs, lost export orders or "
     "layoffs, with the town and type of business.", "Economy"),
    ("Stories about Medicaid renewal problems", "State Senate health committee staff",
     "Looking for first-hand accounts of people losing or nearly losing coverage due to paperwork. Anonymous is fine.",
     "Health care"),
    ("Which schools need building repairs most urgently?", "Assembly education staff",
     "Help us build a list of schools with leaking roofs, broken HVAC or unsafe buildings ahead of the bond debate.",
     "Schools"),
    ("Broadband dead zones in your area", "State broadband office liaison",
     "Please list addresses or areas where households can't get broadband, so we can check them against the maps.",
     "Infrastructure"),
]

HOWTOS = [
    ("Canvassing script for rural doors (tested in 3 counties)", "canvassing",
     "Start with the local issue, not the candidate. Ask: 'What's the biggest problem in town right now?' Listen "
     "for two minutes before you talk. Leave a lit piece with the club's phone number."),
    ("GOTV checklist: the last 72 hours", "gotv",
     "1. Confirm ride volunteers. 2. Text every supporter their polling place. 3. Staff the phone bank from 7am. "
     "4. Have one person tracking turnout lists by precinct."),
    ("How to run a 45-minute club meeting people actually attend", "meetings",
     "Agenda out a week ahead, start on time, one speaker max, end with one concrete action everyone can take. "
     "Food helps."),
    ("Small-dollar fundraising that works for small clubs", "fundraising",
     "Pancake breakfasts, monthly $10 sustainers, and a simple online link on every flyer. Thank donors within 48 "
     "hours."),
    ("Writing and passing a club resolution", "resolutions",
     "Keep it to one page: whereas clauses with facts, then a clear resolved clause. Circulate a draft two weeks "
     "before the vote and send the final to your county committee."),
    ("Recruiting volunteers from your impact-story list", "volunteers",
     "People who share a story care about the issue. Follow up personally within a week and invite them to one "
     "specific, small task."),
    ("Setting up the club's social media in an afternoon", "digital",
     "Pick one platform your members already use. Post twice a week: one local issue, one event. Ask members to "
     "share, not just like."),
]

KNOWLEDGE = [
    ("{town}: who the big employers are", "employers",
     "The hospital, the school district and the packing house are the three biggest employers. The mill closed in "
     "2009 and many families still talk about it."),
    ("{town} history every candidate should know", "history",
     "The town grew up around the railroad depot in the 1890s. The 1950s cannery strike is still remembered — "
     "mention it with respect."),
    ("Landmarks and gathering spots in {town}", "landmarks",
     "The Saturday farmers' market, the VFW hall and the high school football games on Friday night are where you "
     "meet people."),
    ("How the warehouse boom changed {town}", "policy_impact",
     "Warehouse jobs replaced some farm work but truck traffic doubled on the two-lane road. Air quality is a top "
     "concern for parents near the distribution centers."),
    ("Local culture: what matters in {town}", "culture",
     "Faith communities are central here. Many families are bilingual; materials in Spanish are essential."),
]

DISCUSSIONS = [
    ("What's the one issue you hear about most at the doors?", "Economy",
     "Curious what everyone's hearing this month. For us it's grocery prices and rent."),
    ("Ideas for reaching voters who feel ignored by both parties", "Other",
     "Lots of folks here say nobody listens to them. What has actually worked for your club?"),
    ("Should our club host a town hall on the hospital closure?", "Health care",
     "We could invite the hospital board and our Assembly member. Would people come?"),
    ("Carpool sign-ups for the state convention", "Other",
     "Let's coordinate rides from the valley. Reply with where you're leaving from."),
    ("Anyone have experience with ballot chase programs?", "Voting rights",
     "Looking for advice on chasing unreturned mail ballots in a rural area with spotty cell service."),
]

COMMENTS = [
    "Same thing is happening in our county.",
    "Thank you for sharing this — I've forwarded it to our county chair.",
    "Do we know who to contact at the county about this?",
    "We should collect more stories like this for the hearing next month.",
    "I can help with Spanish translation if needed.",
    "This is exactly the kind of thing leadership needs to see.",
    "Our club raised this at the last meeting too. Let's coordinate.",
    "Has anyone reached out to the local paper?",
    "+1. Happy to volunteer on this.",
    "Is there a petition or a public comment period we can join?",
    "Our Assembly member's office asked about this last week — sending them the link.",
    "Great write-up. Adding it to our club's how-to folder.",
]

REPLIES = [
    "Good idea — I'll bring it up with the officers.",
    "I'll reach out to them this week and report back.",
    "Agreed. Let's put it on the agenda.",
    "Thanks, that's helpful.",
]

TOWNS = {
    "06037": ["Lancaster", "Palmdale", "Pomona", "Compton"],
    "06075": ["the Mission", "Bayview"],
    "06001": ["Oakland", "Hayward", "Fremont"],
    "06019": ["Huron", "Mendota", "Selma", "Coalinga"],
    "06029": ["Delano", "Arvin", "Shafter", "Taft"],
    "06023": ["Eureka", "Arcata", "Fortuna"],
    "06089": ["Redding", "Anderson", "Burney"],
    "06073": ["Chula Vista", "El Cajon", "Escondido"],
    "06067": ["Elk Grove", "Galt", "Rancho Cordova"],
    "06065": ["Coachella", "Mecca", "Blythe", "Hemet"],
    "06107": ["Visalia", "Porterville", "Lindsay", "Dinuba"],
    "06093": ["Yreka", "Mount Shasta", "Weed"],
}

EXPERTISE = [
    "Canvassing", "Phone banking", "Fundraising", "Graphic design", "Social media", "Data analysis", "Spanish",
    "Public speaking", "Health policy", "Education policy", "Labor law", "Water policy", "Agriculture",
    "Small business", "Grant writing", "Video production", "Web development", "Voter registration",
    "Event planning", "Press relations", "Veterans affairs", "Housing policy", "Election law", "Tagalog",
    "Mandarin", "Accounting", "Volunteer training",
]

TITLES = [
    "Retired teacher", "Nurse", "Small business owner", "Union steward", "Farmer", "Software engineer",
    "Attorney", "Student", "Social worker", "Veteran", "Graphic designer", "Accountant", "Pastor",
    "Community organizer", "Firefighter (retired)", "Librarian",
]
