"""Spanish copy for carlaandpablo.com/es/ (mirrors en.py key for key).

Written in Mexican Spanish with "usted", to match the Spanish Google Form. The RSVP
questions themselves come from the Spanish Google Form, not from this file.

Strings may contain simple inline HTML (<strong>, <em>, <a>, <sup>), which is
rendered as-is.
"""

LANG = "es"

META = {
    "title": "Carla y Pablo · 19 de junio de 2027 · Cozumel",
    "description": "Acompañe a Carla y Pablo en su boda en Dreams Cozumel Cape Resort & Spa, el 19 de junio de 2027.",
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
    ("venue", "Lugar"),
    ("events", "Eventos"),
    ("travel", "Viaje"),
    ("accommodations", "Hospedaje"),
    ("dress-code", "Vestimenta"),
    ("explore", "Explorar"),
    ("registry", "Mesa de regalos"),
    ("photos", "Fotos"),
    ("rsvp", "RSVP"),
]
MENU_LABEL = "Menú"

POPUP = {
    "rsvp_button": "RSVP",
    "close_label": "Cerrar",
}

WELCOME = {
    "heading": "Bienvenidos",
    "body": (
        "Estamos muy emocionados de celebrar nuestro matrimonio con nuestras personas favoritas. "
        "Aquí encontrará todo lo que necesita para celebrar con nosotros: los detalles de los eventos, "
        "información sobre el hospedaje, la vestimenta y el RSVP. Gracias por ser parte de nuestra "
        "historia. ¡Nos morimos de ganas de crear más recuerdos con usted!"
    ),
}

VENUE = {
    "heading": "Lugar",
    "name": "Dreams Cozumel Cape Resort &amp; Spa",
    "address": "Carrera Costera Sur Km 12.9, 77600 Quintana Roo, Q.R., México",
    "link_intro": "Conozca las habitaciones y amenidades en",
    "link_text": "World of Hyatt",
    "link_url": "https://www.hyatt.com/dreams/es-ES/drczm-cozumel-cape-resort-spa",
}

EVENTS = {
    "heading": "Eventos",
    "items": [
        {
            "title": "Cena de bienvenida",
            "date": "18 de junio",
            "place": "Playa de Dreams",
            "time": "a las 7 de la noche",
            "note": "",
        },
        {
            "title": "Ceremonia de boda",
            "date": "19 de junio",
            "place": "Capilla de Nuestra Señora de Aránzazu",
            "time": "a las 4 de la tarde",
            "note": "Seguida de un cóctel y la recepción",
        },
    ],
}

TRAVEL = {
    "heading": "Viaje",
    "lead": "Le recomendamos ampliamente volar al<br>Aeropuerto Internacional de Cozumel (CZM)",
    "body": (
        "Para los invitados que lleguen el 17 de junio o el 18 de junio por la tarde, "
        "contrataremos un servicio privado de transporte del aeropuerto al resort "
        "(un trayecto de 30 minutos)"
    ),
    "note": (
        "<em class=\"warn\">No</em> le recomendamos volar a Cancún (CUN). Ese trayecto "
        "implicaría manejar 1 hora hacia el sur hasta Playa del Carmen, tomar un ferry de "
        "45 minutos y manejar otros 25 minutos hacia el sur hasta el resort"
    ),
}

ACCOMMODATIONS = {
    "heading": "Hospedaje",
    "paragraphs": [
        "Celebraremos en el espectacular <strong>Dreams Cozumel Cape Resort &amp; Spa</strong>, "
        "un resort todo incluido frente al mar, ubicado en el extremo sur de la isla "
        "con vista al mar Caribe.",
        "Por su ubicación tranquila y algo apartada, <strong>le recomendamos ampliamente "
        "hospedarse en el resort</strong>: sin el estrés de rentar un coche ni de organizar "
        "traslados, con comida y bebidas incluidas, y con vistas increíbles a la playa y al atardecer.",
    ],
    "room_block": "Pronto compartiremos los detalles del bloque de habitaciones",
    "adults_only": (
        "Si prefiere una experiencia solo para adultos, le recomendamos el resort hermano "
        "<strong>Secrets Aura</strong>, que está a poca distancia caminando de Dreams."
    ),
    "notice": [
        "Si usted y su grupo deciden hospedarse en otro lugar, tome en cuenta que no ofreceremos "
        "transporte y que deberá comprar un pase de día del resort por "
        "<span class=\"warn\">$1,800 (MXN)</span>.",
        "Si planea asistir tanto a la cena de bienvenida el 18 de junio como a la boda el "
        "19 de junio, necesitará comprar <strong>dos</strong> pases de día.",
    ],
}

DRESS_CODE = {
    "heading": "Vestimenta",
    "items": [
        {
            "event": "Cena de bienvenida",
            "style": "Costero y fresco",
            "details": "Vestidos ligeros, camisas de lino,<br>ropa de playa elegante, sandalias",
        },
        {
            "event": "Ceremonia de boda",
            "style": "Formal tropical",
            "details": "Vestidos largos y vaporosos, trajes o guayaberas,<br>tacones y zapatos de vestir",
        },
    ],
    "notes": [
        "Le sugerimos colores alegres y vivos—como coral de hibisco, mango soleado, azul laguna, "
        "rosa buganvilia y verdes intensos—así como estampados florales llamativos y divertidos motivos tropicales.",
        "Lo más importante es su comodidad. Seguramente hará calor (alrededor de "
        "<strong>24–32 °C</strong>), así que recomendamos telas ligeras y frescas como lino, "
        "algodón, seda o chifón.",
    ],
}

EXPLORE = {
    "heading": "Descubra Cozumel",
    "scroll": "Deslice",
    # Two moving rows (slides 28–30): row 1 drifts left, row 2 drifts right.
    # Each item is a photo (w/h = pixel size of the file) followed by a pink card.
    "rows": [
        [
            {
                "photo": "catamaran.jpg", "w": 427, "h": 640,
                "alt": "Una palmera inclinada sobre las tranquilas aguas turquesa del Caribe",
                "html": '<strong>Catamarán a El Cielo</strong> para hacer snorkel en los bajos de Palancar (¡puede reservarse para que lo recojan en el resort!)',
            },
            {
                "photo": "san-miguel.jpg", "w": 960, "h": 640,
                "alt": "Una calle de San Miguel con tiendas bajo papel picado de colores",
                "html": 'Visite San Miguel, pasee por la <strong>plaza principal y el malecón</strong>, vaya de compras y pruebe comida yucateca como cochinita pibil, ceviche y marquesitas',
            },
            {
                "photo": "xcaret.jpg", "w": 746, "h": 640,
                "alt": "Flamencos rosas en el parque Xcaret",
                "html": 'Pase el día en uno de los <strong>lugares favoritos de Carla y Pablo</strong>: ¡<a href="https://www.xcaret.com/es/" target="_blank" rel="noopener">Xcaret</a>! Tome el ferry a Playa del Carmen y un autobús lo recogerá para llevarlo directamente al parque. El concierge del hotel puede ayudarle a reservar',
            },
            {
                "photo": "chankanaab.jpg", "w": 853, "h": 640,
                "alt": "Bañistas y kayaks junto a palapas sobre el agua en Chankanaab",
                "html": 'Si viaja con niños, considere pasar un día en el <strong>Parque Chankanaab</strong>',
            },
        ],
        [
            {
                "photo": "scuba.jpg", "w": 962, "h": 640,
                "alt": "Un pelícano sobre una roca junto a equipo de buceo frente al mar",
                "html": '¡Cozumel está lleno de <strong>deportes acuáticos</strong>! Considere hacer snorkel, buceo, paddle board, moto acuática, flyboard, banana boat y kayak',
            },
            {
                "photo": "buggy.jpg", "w": 427, "h": 640,
                "alt": "Olas rompiendo en la costa este de Cozumel, rocosa y virgen",
                "html": '<strong>Rente un buggy o una moto</strong> para recorrer la costa este, todavía virgen, con sus calas rocosas y sus relajados bares de playa, o <strong>dele la vuelta a la isla</strong>',
            },
            {
                "photo": "punta-sur.jpg", "w": 846, "h": 640,
                "alt": "Vista aérea del faro de Punta Sur entre la laguna y la playa",
                "html": 'Explore el <strong>Parque Ecológico Punta Sur</strong>',
            },
            {
                "photo": "mayan-ruins.jpg", "w": 960, "h": 640,
                "alt": "Vista aérea de la selva verde de Cozumel que llega hasta el mar",
                "html": 'Conozca las <strong>ruinas mayas</strong> de San Gervasio',
            },
        ],
    ],
}

REGISTRY = {
    "heading": "Mesa de regalos",
    "tagline": "Su presencia en Cozumel es el mejor regalo",
    "subline": "Sabemos que viajar para acompañarnos ya es, en sí, un generoso acto de amor.<br>"
               "No es necesario ni esperamos ningún regalo.",
    "paragraphs": [
        "Si usted es artista y desea crear algo como regalo, nos sentiríamos verdaderamente honrados.",
        "Si le gustaría regalarnos una canción o un baile en la boda, por favor "
        "<a href=\"mailto:jpvelez2002@gmail.com\">contacte a Pablo</a> para platicarlo.",
    ],
    "contribute": "Para quienes deseen contribuir a nuestra vida juntos, "
                  "preparamos una forma sencilla de enviar un regalo en línea.",
    "gift_button": "Enviar un regalo",
    "gift_button_note": "Abre una página segura de Stripe en una pestaña nueva",
    # Shown under an inactive button until STRIPE_GIFT_LINK is set in website/app.py.
    "gift_coming_soon": "Muy pronto podrá enviar regalos en línea a través de Stripe.",
}

PHOTOS = {
    "heading": "Nuestro compromiso en fotos",
    "scroll": "Deslice",
    "credit": 'Fotografía de <a href="https://www.instagram.com/cowboy.stetson.fotographia/" target="_blank" rel="noopener">@cowboy.stetson.fotographia</a>',
    "carousel_label": "Fotos de compromiso. Pase el cursor y desplácese hacia los lados, o arrastre, para verlas.",
    "alts": [
        "Carla y Pablo abrazados frente a un edificio de la misión",
        "Carla y Pablo en la puerta de una iglesia blanca de la misión",
        "Carla y Pablo bajo un arco de rosas",
        "Carla y Pablo caminando por un sendero bordeado de rosales",
        "Carla y Pablo sentados juntos en unos escalones de piedra",
        "Carla y Pablo entre las rosas",
        "Acercamiento en blanco y negro del anillo de compromiso",
        "Carla y Pablo sentados junto a una fuente",
        "Pablo inclinando a Carla en el jardín",
        "Un jardín de rosas en flor",
    ],
}

RSVP = {
    "heading": "RSVP",
    "kicker": "Acompáñenos en Cozumel",
    "deadline": "Le agradeceremos confirmar a más tardar el 1 de abril de 2027",
    "prompt": "Para encontrar su invitación y confirmar su asistencia, escriba su primer nombre y su primer apellido tal como aparecen en la invitación",
    "first_label": "Primer nombre",
    "last_label": "Primer apellido",
    "button": "RSVP",
    # Strings used by static/js/rsvp.js. Keys error_<code> match the error codes
    # returned by rsvp-backend/Code.gs; "error" is the fallback.
    "js": {
        "looking_up": "Buscando su invitación…",
        "error": "No pudimos conectarnos con el servicio de RSVP. Por favor, intente de nuevo en un momento.",
        "error_not_found": "No encontramos una invitación con ese nombre. Por favor, revise la ortografía y use el nombre que aparece en su invitación, o contáctenos.",
        "error_missing_name": "Por favor, escriba su primer nombre y su primer apellido.",
        "error_ambiguous": "Encontramos más de una invitación con ese nombre. Por favor, escriba también su segundo apellido, o contáctenos.",
        "error_invalid": "Algunas respuestas necesitan revisarse. Están resaltadas arriba.",
        "error_busy": "Estamos recibiendo muchas confirmaciones en este momento. Por favor, intente de nuevo en un momento.",
        "error_server_error": "Algo salió mal de nuestro lado. Por favor, intente de nuevo o use el enlace al formulario de Google que aparece abajo.",
        "error_submit": "No pudimos enviar su RSVP. Por favor, intente de nuevo o use el enlace al formulario de Google que aparece abajo.",
        "found_title": "Encontramos su invitación",
        "found_body": "¡Bienvenidos, {names}! Por favor, responda las preguntas a continuación.",
        "found_body_link": "¡Bienvenidos, {names}! Su formulario de RSVP está listo, con sus nombres ya escritos.",
        "submitted_title": "Ya recibimos su RSVP",
        "submitted_body": "¡Gracias, {names}! Puede cambiar cualquiera de sus respuestas hasta el 1 de abril de 2027.",
        "submitted_body_form": "¡Gracias, {names}! Sus respuestas aparecen abajo. Cambie lo que desee y presione Actualizar.",
        "last_updated": "Última actualización: {date}.",
        "open_form": "Continuar al RSVP",
        "open_edit": "Actualizar su RSVP",
        "open_google": "¿Tiene algún problema? Abra este RSVP en Google Forms",
        "choose": "Por favor, elija…",
        "other": "Otro:",
        "unsupported": "por favor, responda esta pregunta en Google Forms (enlace abajo).",
        # The country-code hint follows the language of the *Google Form* the questions come
        # from (keyed by the Guest List's "Preferred Language"), not the site language, so
        # this block is identical in en.py and es.py.
        "form_phone": {
            "English": {"hint": "Please start with the country code, e.g. +1 or +52",
                        "placeholder": "+1 555 123 4567"},
            "Spanish": {"hint": "Por favor, empiece con la clave del país, p. ej. +52 o +1",
                        "placeholder": "+52 55 1234 5678"},
        },
        "phone_invalid": "Por favor, empiece el número de teléfono con la clave del país, p. ej. +52 o +1.",
        "required_note": "* Obligatorio",
        "missing_required": "Por favor, responda las preguntas resaltadas.",
        "submit": "Enviar RSVP",
        "submit_update": "Actualizar RSVP",
        "sending": "Enviando…",
        "thanks_title": "¡Muchas gracias!",
        "thanks": "Recibimos su RSVP. Puede volver a buscar su nombre aquí para cambiarlo hasta el 1 de abril de 2027.",
        "thanks_updated": "Su RSVP se actualizó.",
        "new_tab_note": "El formulario se abre en una pestaña nueva.",
    },
}

FOOTER = {
    "contact_label": "Contacto:",
    "email": "carla.joy.becker@gmail.com",
}

# Entrance hero at the top of /es/ (slide 21).
ENTRANCE = {
    "continue": "Continuar",
}
