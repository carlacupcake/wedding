"""English copy for carlaandpablo.com/en/.

Every word on the main site lives in this file. To make the Spanish site, copy
this file to es.py, translate the strings, and keep the keys/structure the same.

Strings may contain simple inline HTML (<strong>, <em>, <a>, <sup>), which is
rendered as-is. Plain text is fine everywhere.
"""

LANG = "en"

META = {
    "title": "Carla & Pablo · June 19, 2027 · Cozumel",
    "description": "Join Carla and Pablo for their wedding at Dreams Cozumel Cape Resort & Spa, June 19, 2027.",
}

BRAND = "Carla &amp; Pablo"
YEAR = "2027"
# Full names on the pink language page and entrance (option B: two lines, small "&").
# The pop-up, menu bar and footer keep BRAND.
FULL_NAMES = [
    'Carla Joy Becker <span class="amp">&amp;</span>',
    "José Pablo Vélez Sánchez",
]

# (section id, nav label). Order here is the order of the nav links.
NAV = [
    ("venue", "Venue"),
    ("events", "Events"),
    ("travel", "Travel"),
    ("accommodations", "Accommodations"),
    ("dress-code", "Dress Code"),
    ("explore", "Explore"),
    ("registry", "Registry"),
    ("photos", "Photos"),
    ("rsvp", "RSVP"),
]
MENU_LABEL = "Menu"

POPUP = {
    "rsvp_button": "RSVP",
    "close_label": "Close",
}

WELCOME = {
    "heading": "Welcome",
    "body": (
        "We are so excited to celebrate our marriage with our favorite people. Here, you’ll "
        "find everything you need to celebrate with us – event details, accommodation notes, "
        "dress code, and RSVP. Thank you for being a part of our story. We can’t wait to make "
        "more memories with you!"
    ),
}

VENUE = {
    "heading": "Venue",
    "name": "Dreams Cozumel Cape Resort &amp; Spa",
    "address": "Carrera Costera Sur Km 12.9, 77600 Quintana Roo, Q.R., México",
    "link_intro": "Explore rooms and amenities on",
    "link_text": "World of Hyatt",
    "link_url": "https://www.hyattinclusivecollection.com/en/resorts-hotels/dreams/mexico/cozumel-cape-resort-spa/",
}

EVENTS = {
    "heading": "Events",
    "items": [
        {
            "title": "Welcome Dinner",
            "date": "June 18<sup>th</sup>",
            "place": "Dreams Beachfront",
            "time": "at 7 o’clock in the evening",
            "note": "",
        },
        {
            "title": "Wedding Ceremony",
            "date": "June 19<sup>th</sup>",
            "place": "Chapel Our Lady of Aranzazu",
            "time": "at 4 o’clock in the afternoon",
            "note": "Followed by a cocktail hour and reception",
        },
    ],
}

TRAVEL = {
    "heading": "Travel",
    "lead": "We highly recommend flying to<br>Cozumel International Airport (CZM)",
    "body": (
        "For guests arriving on June 17<sup>th</sup> or June 18<sup>th</sup> in the afternoon, "
        "we will be chartering a private black car service to transport guests from the "
        "airport to the resort (a 30-minute drive)"
    ),
    "note": (
        "We <em class=\"warn\">do not</em> recommend flying to Cancún (CUN). Such a journey "
        "would require driving 1 hour south to Playa Del Carmen, taking a 45-minute-long "
        "ferry, and driving another 25 minutes south to the resort"
    ),
}

ACCOMMODATIONS = {
    "heading": "Accommodations",
    "paragraphs": [
        "We will be celebrating at the stunning <strong>Dreams Cozumel Cape Resort &amp; Spa</strong>, "
        "a beachfront all-inclusive resort perched at the southern tip of the island "
        "overlooking the Caribbean Sea.",
        "Due to its peaceful and somewhat secluded location, <strong>we highly recommend "
        "staying at the resort</strong> – no stress from renting a car or arranging transfers, "
        "all-inclusive food and drinks, and incredible views of the beach and sunset.",
    ],
    "room_block": "Room block details to be shared soon",
    "adults_only": (
        "If you prefer an adults-only experience, we recommend the sister resort "
        "<strong>Secrets Aura</strong>, which is walking distance from Dreams."
    ),
    "notice": [
        "If you and your party choose to stay elsewhere, please know that we will not provide "
        "transportation, and you will be required to purchase a resort day pass for "
        "<span class=\"warn\">$90 (USD)</span>.",
        "If you plan to attend both the welcome dinner on June 18th and the wedding on "
        "June 19th, you will need to purchase <strong>two</strong> day passes.",
    ],
}

DRESS_CODE = {
    "heading": "Dress Code",
    "items": [
        {
            "event": "Welcome Dinner",
            "style": "Breezy Coastal Resort",
            "details": "Sundresses, linen shirts,<br>resort wear, sandals",
        },
        {
            "event": "Wedding Ceremony",
            "style": "Formal Tropical",
            "details": "Flowing gowns, suits or guayaberas,<br>heels and dress shoes",
        },
    ],
    # Shown under the two columns (slide 30). The <br> in each "details" keeps both
    # columns at two lines.
    "notes": [
        "Consider bright, happy colors—like hibiscus coral, sunny mango, lagoon blue, "
        "bougainvillea pink, and lush greens—as well as bold floral prints and fun tropical patterns.",
        "Most importantly, we want you to be comfortable. Temperatures will likely be warm "
        "(around <strong>75–90°F</strong>), so we strongly encourage lightweight, breathable "
        "fabrics like linen, cotton, silk, or chiffon.",
    ],
}

EXPLORE = {
    "heading": "Explore Cozumel",
    "scroll": "Scroll",   # hint above row 1 (→) and below row 2 (←)
    # Two moving rows (slides 28–30): row 1 drifts left, row 2 drifts right.
    # Each item is a photo (w/h = pixel size of the file) followed by a pink card.
    "rows": [
        [
            {
                "photo": "catamaran.jpg", "w": 427, "h": 640,
                "alt": "A palm tree leaning over calm turquoise Caribbean water",
                "html": '<strong>Catamaran to El Cielo</strong> for snorkeling in the Palancar Shallows (can be booked to pick you up from the resort!)',
            },
            {
                "photo": "san-miguel.jpg", "w": 960, "h": 640,
                "alt": "A San Miguel street lined with shops under colourful papel picado",
                "html": 'Visit San Miguel, walk around the <strong>town square and waterfront</strong>, shop, and eat Yucatecan food like cochinita pibil, ceviche, and marquesitas',
            },
            {
                "photo": "xcaret.jpg", "w": 746, "h": 640,
                "alt": "Pink flamingos at Xcaret park",
                "html": 'Spend the day at one of <strong>Carla &amp; Pablo’s favorites</strong> – <a href="https://www.xcaret.com/en/" target="_blank" rel="noopener">Xcaret</a>! Take the ferry to Playa del Carmen and get picked up by a bus that takes you directly to the park. The hotel concierge can help you book it',
            },
            {
                "photo": "chankanaab.jpg", "w": 853, "h": 640,
                "alt": "Swimmers and kayaks near thatched palapas over the water at Chankanaab",
                "html": 'If you have kids, consider a day at <strong>Chankanaab Adventure Beach Park</strong>',
            },
        ],
        [
            {
                "photo": "scuba.jpg", "w": 962, "h": 640,
                "alt": "A pelican on a rock beside scuba gear by the sea",
                "html": 'There are <strong>watersports</strong> galore in Cozumel! Consider snorkeling, SCUBA, paddle boarding, jet skiing, flyboarding, banana boating, and kayaking',
            },
            {
                "photo": "buggy.jpg", "w": 427, "h": 640,
                "alt": "Waves breaking on the rocky, undeveloped east coast of Cozumel",
                "html": '<strong>Rent a buggy or motor bike</strong> to explore the undeveloped eastern coast, its rocky coves and laidback beach bars, or <strong>circumnavigate the island</strong>',
            },
            {
                "photo": "punta-sur.jpg", "w": 846, "h": 640,
                "alt": "Aerial view of the Punta Sur lighthouse between the lagoon and the beach",
                "html": 'Explore <strong>Punta Sur Eco Beach Park</strong>',
            },
            {
                "photo": "mayan-ruins.jpg", "w": 960, "h": 640,
                "alt": "Aerial view of Cozumel’s green jungle stretching to the sea",
                "html": 'See the <strong>Mayan ruins</strong> at San Gervasio',
            },
        ],
    ],
}

REGISTRY = {
    "heading": "Registry",
    "tagline": "Your presence in Cozumel is the greatest gift",
    "subline": "We know that traveling to be with us is a generous act of love itself.<br>"
               "No gift is necessary or expected.",
    "paragraphs": [
        "If you are an artist and want to create something as a gift, we would be truly honored.",
        "If you would like to give the gift of song or dance at the wedding, please "
        "<a href=\"mailto:carla.joy.becker@gmail.com\">contact Carla</a> about the possibility.",
    ],
    "contribute": "For those who would like to contribute to our life together, "
                  "we have set up a simple way to send a gift online.",
    "gift_button": "Send a Gift",
    "gift_button_note": "Opens a secure Stripe page in a new tab",
    # Shown under an inactive button until STRIPE_GIFT_LINK is set in website/app.py.
    "gift_coming_soon": "Online gifting via Stripe opens soon.",
}

PHOTOS = {
    "heading": "Our Engagement in Photos",
    "scroll": "Scroll",
    "credit": 'Photography by <a href="https://www.instagram.com/cowboy.stetson.fotographia/" target="_blank" rel="noopener">@cowboy.stetson.fotographia</a>',
    "carousel_label": "Engagement photos. Hover and scroll sideways, or drag, to browse.",
    "alts": [
        "Carla and Pablo embracing in front of a mission building",
        "Carla and Pablo at the doors of a white mission church",
        "Carla and Pablo beneath an arch of roses",
        "Carla and Pablo walking down a path lined with rose bushes",
        "Carla and Pablo sitting together on stone steps",
        "Carla and Pablo among the roses",
        "Black-and-white close-up of the engagement ring",
        "Carla and Pablo sitting by a fountain",
        "Pablo dipping Carla on the lawn",
        "A rose garden in bloom",
    ],
}

RSVP = {
    "heading": "RSVP",
    "kicker": "Join us in Cozumel",
    "deadline": "Kindly respond by April 1, 2027",
    "prompt": "Please enter your first and last name, as they appear on your invitation, to find your invitation and confirm your attendance",
    "first_label": "First name",
    "last_label": "Last name",
    "button": "RSVP",
    # Strings used by static/js/rsvp.js. Keys error_<code> match the error codes
    # returned by rsvp-backend/Code.gs; "error" is the fallback.
    "js": {
        "looking_up": "Looking up your invitation…",
        "error": "We couldn’t reach the RSVP service. Please try again in a moment.",
        "error_not_found": "We couldn’t find an invitation under that name. Please check the spelling and use the name on your invitation, or contact us.",
        "error_missing_name": "Please enter both your first and last name.",
        "error_ambiguous": "More than one invitation matches that name. Please enter your full last name as it appears on your invitation, or contact us.",
        "error_invalid": "A few answers need another look. They’re highlighted above.",
        "error_busy": "Lots of RSVPs are arriving right now. Please try again in a moment.",
        "error_server_error": "Something went wrong on our side. Please try again, or use the Google Form link below.",
        "error_submit": "We couldn’t send your RSVP. Please try again, or use the Google Form link below.",
        "found_title": "We found your invitation",
        "found_body": "Welcome, {names}! Please answer the questions below.",
        "found_body_link": "Welcome, {names}! Your RSVP form is ready, with your names filled in.",
        "submitted_title": "We have your RSVP",
        "submitted_body": "Thank you, {names}! You can change any of your answers until April 1, 2027.",
        "submitted_body_form": "Thank you, {names}! Your answers are below. Change anything you like and press Update.",
        "last_updated": "Last updated {date}.",
        "open_form": "Continue to RSVP",
        "open_edit": "Update your RSVP",
        "open_google": "Having trouble? Open this RSVP in Google Forms instead",
        "choose": "Please choose…",
        "other": "Other:",
        "unsupported": "please answer this one in Google Forms (link below).",
        # The country-code hint follows the language of the *Google Form* the questions come
        # from (keyed by the Guest List's "Preferred Language"), not the site language, so
        # this block is identical in en.py and es.py.
        "form_phone": {
            "English": {"hint": "Please start with the country code, e.g. +1 or +52",
                        "placeholder": "+1 555 123 4567"},
            "Spanish": {"hint": "Por favor, empiece con la clave del país, p. ej. +52 o +1",
                        "placeholder": "+52 55 1234 5678"},
        },
        "phone_invalid": "Please start the phone number with the country code, e.g. +1 or +52.",
        "required_note": "* Required",
        "missing_required": "Please answer the highlighted questions.",
        "submit": "Send RSVP",
        "submit_update": "Update RSVP",
        "sending": "Sending…",
        "thanks_title": "Thank you!",
        "thanks": "Your RSVP has been received. You can come back and look up your name again to change it until April 1, 2027.",
        "thanks_updated": "Your RSVP has been updated.",
        "new_tab_note": "The form opens in a new tab.",
    },
}

FOOTER = {
    "contact_label": "Contact:",
    "email": "carla.joy.becker@gmail.com",
}

# Entrance hero at the top of /en/ (slide 21).
ENTRANCE = {
    "continue": "Continue",
}
