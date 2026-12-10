(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.DON_ROBERT_GUESTS_DATA = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function slugify(value) {
    return String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 64);
  }

  function normalizePhone(raw) {
    const digits = String(raw || "").replace(/\D/g, "");
    if (!digits) return "";
    if (digits.length === 10 && digits.startsWith("09")) {
      return "593" + digits.slice(1);
    }
    if (digits.length === 9 && digits.startsWith("9")) {
      return "593" + digits;
    }
    return digits;
  }

  const RAW_GUESTS = [
    // --- LISTA ECUADOR (74) ---
    { list: "ecuador", no: 1, name: "SR. JULIO FLORES PALOMINO Y SRA.", passes: 2, country: "ECUADOR", excelSent: true, confirmed: 2, rawPhone: "0996062167" },
    { list: "ecuador", no: 2, name: "SR. NICOLAY MOSCOSO Y SRA.", passes: null, country: "ECUADOR", excelSent: true, confirmed: null, rawPhone: "0993924361" },
    { list: "ecuador", no: 3, name: "SR. EDUARDO FLORES CHAVEZ Y SRA.", passes: 2, country: "ECUADOR", excelSent: true, confirmed: 2, rawPhone: "0992780825" },
    { list: "ecuador", no: 4, name: "SR. ANDRES VALENCIA Y SRA.", passes: 2, country: "ECUADOR", excelSent: true, confirmed: 2, rawPhone: "0999506060" },
    { list: "ecuador", no: 5, name: "SR. JOHNATAN CHAVEZ Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0997414463" },
    { list: "ecuador", no: 6, name: "SR. LESIBER MENDOZA, SRA. E HIJA", passes: 3, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0983392348" },
    { list: "ecuador", no: 7, name: "HERMANAS CHAVEZ MENENDEZ", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0968037058" },
    { list: "ecuador", no: 8, name: "SR. PATRICIO CHAVEZ Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0967789368" },
    { list: "ecuador", no: 9, name: "SRA. AZUCENA CHANCAY", passes: 1, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0986672842" },
    { list: "ecuador", no: 10, name: "SR. JOSE ALFREDO CEDEÑO", passes: 1, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0989504282" },
    { list: "ecuador", no: 11, name: "SR. JUAN PABLO CEDEÑO Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0963212640" },
    { list: "ecuador", no: 12, name: "SR. JORGE VELASQUEZ Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0994690813" },
    { list: "ecuador", no: 13, name: "SR. JOSE ALCIVAR Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0958879930" },
    { list: "ecuador", no: 14, name: "SR. JORGE ENRIQUE VELASQUEZ CEDEÑO", passes: 1, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0983180734" },
    { list: "ecuador", no: 15, name: "SR. JAVIER GARCIA Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0992449922" },
    { list: "ecuador", no: 16, name: "SR. HUGO GONZALEZ Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0998649693" },
    { list: "ecuador", no: 17, name: "SR. JORGE IZURIETA TORRES Y SRA.", passes: 2, country: "ECUADOR", excelSent: true, confirmed: null, rawPhone: "0960146357" },
    { list: "ecuador", no: 18, name: "SR. JORGE IZURIETA Y SRA.", passes: 2, country: "ECUADOR", excelSent: true, confirmed: 2, rawPhone: "0997217512" },
    { list: "ecuador", no: 19, name: "SR. FERNANDO CEDEÑO Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0989670532" },
    { list: "ecuador", no: 20, name: "SR. RODRIGO GONZALEZ Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0984660531" },
    { list: "ecuador", no: 21, name: "SRA. GEMA CEDEÑO CHERREZ", passes: 1, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0939028364" },
    { list: "ecuador", no: 22, name: "SR. ANTHONY NAVARRETE Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0990257497" },
    { list: "ecuador", no: 23, name: "SR. FREDDY CEDEÑO Y FAMILIA", passes: 4, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0991606121" },
    { list: "ecuador", no: 24, name: "SRTA. VENUS CEDEÑO", passes: 1, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0999102164" },
    { list: "ecuador", no: 25, name: "SR. GREGORIO CEDEÑO Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0994821095" },
    { list: "ecuador", no: 26, name: "SRA. MARIA JOSE CEDEÑO DUPLAA", passes: 1, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0961371543" },
    { list: "ecuador", no: 27, name: "SR. BRYAN BOWEN Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0958898807" },
    { list: "ecuador", no: 28, name: "SR. JUAN CARLOS CEDEÑO, SRA. E HIJO", passes: 3, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0994760846" },
    { list: "ecuador", no: 29, name: "SR. RENATO POVEA Y FAMILIA", passes: 4, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0997295342" },
    { list: "ecuador", no: 30, name: "SR. JEAN VUILLET Y ANA BELEN", passes: 2, country: "ECUADOR", excelSent: true, confirmed: 2, rawPhone: "0995554180" },
    { list: "ecuador", no: 31, name: "SR. ROBERTO CHAVEZ Y FAMILIA", passes: 4, country: "ECUADOR", excelSent: true, confirmed: 4, rawPhone: "0982209411" },
    { list: "ecuador", no: 32, name: "ROBERT Y LOLY", passes: 2, country: "ECUADOR", excelSent: true, confirmed: 2, rawPhone: "" },
    { list: "ecuador", no: 33, name: "SR. CARLOS CEVALLOS Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0997357926" },
    { list: "ecuador", no: 34, name: "SR. ERNESTO MENDOZA Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0999628032" },
    { list: "ecuador", no: 35, name: "SR. ERNESTO MENDOZA SOLORZANO Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0969691783" },
    { list: "ecuador", no: 36, name: "SR. JONATHAN MENDOZA Y SRA.", passes: 2, country: "CHILE", excelSent: false, confirmed: null, rawPhone: "56975890742" },
    { list: "ecuador", no: 37, name: "SR. MIGUEL PALACIOS Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0999628145" },
    { list: "ecuador", no: 38, name: "SR. EUGENIO MORENO Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0999489707" },
    { list: "ecuador", no: 39, name: "SR. GALO VARGAS Y SRA.", passes: 2, country: "ECUADOR", excelSent: true, confirmed: null, rawPhone: "0998860353" },
    { list: "ecuador", no: 40, name: "SR. JUAN RAMON CEVALLOS Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0985199812" },
    { list: "ecuador", no: 41, name: "SR. ORLANDO ESPINOZA Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0995869898" },
    { list: "ecuador", no: 42, name: "SRA. PATRICIA TRAVERSO", passes: 1, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0998051399" },
    { list: "ecuador", no: 43, name: "SR. JOHN SAETEROS GARCIA", passes: 1, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0980311382" },
    { list: "ecuador", no: 44, name: "SR. ALBERTO GONZALEZ Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0992808139" },
    { list: "ecuador", no: 45, name: "SR. RICARDO GONZALEZ Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0989552875" },
    { list: "ecuador", no: 46, name: "SRA. JACQUELINE SAETEROS SIERRA", passes: 1, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0999163542" },
    { list: "ecuador", no: 47, name: "SRA. ARACELY CEDEÑO CHILAN", passes: 1, country: "ECUADOR", excelSent: true, confirmed: null, rawPhone: "0992174537" },
    { list: "ecuador", no: 48, name: "SR. JAVIER GUERRERO Y SRA.", passes: 2, country: "ECUADOR", excelSent: true, confirmed: null, rawPhone: "0989088074" },
    { list: "ecuador", no: 49, name: "SR. CESAR MACIAS Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0987151354" },
    { list: "ecuador", no: 50, name: "SRA. ANA SORNOZA DE PONCE", passes: 1, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0988199949" },
    { list: "ecuador", no: 51, name: "SR. BYRON MACIAS Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0989972460" },
    { list: "ecuador", no: 52, name: "SR. FABIAN YANEZ Y SRA.", passes: 2, country: "ECUADOR", excelSent: true, confirmed: null, rawPhone: "0998287612" },
    { list: "ecuador", no: 53, name: "SRA. ANDREA SAETEROS MOREIRA", passes: 1, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0994457766" },
    { list: "ecuador", no: 54, name: "SR. JOHNNY ANDRADE Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0997242715" },
    { list: "ecuador", no: 55, name: "SR. HOLGER GARCIA Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0999857753" },
    { list: "ecuador", no: 56, name: "SR. FELIX ALCIVAR Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "" },
    { list: "ecuador", no: 57, name: "SR. FRANCISCO COBO Y SRA.", passes: 2, country: "ECUADOR", excelSent: true, confirmed: null, rawPhone: "0998032869" },
    { list: "ecuador", no: 58, name: "SR. JORGE TAPIA Y SRA.", passes: 2, country: "ECUADOR", excelSent: true, confirmed: null, rawPhone: "0997992367" },
    { list: "ecuador", no: 59, name: "SR. RICHARD MACIAS Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0992545654" },
    { list: "ecuador", no: 60, name: "SR. JOSELO MIELES Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0985945465" },
    { list: "ecuador", no: 61, name: "SR. LUIS RIVADENEIRA Y SRA.", passes: 2, country: "ECUADOR", excelSent: true, confirmed: null, rawPhone: "0997322030" },
    { list: "ecuador", no: 62, name: "SRA. AURISTELA BRAVO", passes: 1, country: "ECUADOR", excelSent: true, confirmed: null, rawPhone: "0999836538" },
    { list: "ecuador", no: 63, name: "SRA. VIVIANA VASQUEZ", passes: 1, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0994562640" },
    { list: "ecuador", no: 64, name: "SR. RAMON MORAN Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0999124522" },
    { list: "ecuador", no: 65, name: "SR. GABRIEL DELGADO Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0959844324" },
    { list: "ecuador", no: 66, name: "SR. WILTON SOLORZANO Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0996744204" },
    { list: "ecuador", no: 67, name: "SR. OSCAR SOLORZANO Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0969055746" },
    { list: "ecuador", no: 68, name: "SR. MARCELO POLANCO Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "" },
    { list: "ecuador", no: 69, name: "SRA. SUSANA POLANCO", passes: 1, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0987272519" },
    { list: "ecuador", no: 70, name: "SRA. MIRIAM POLANCO", passes: 1, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "" },
    { list: "ecuador", no: 71, name: "SR. JUAN VILLEGAS Y SRA.", passes: 2, country: "ECUADOR", excelSent: true, confirmed: null, rawPhone: "0992714247" },
    { list: "ecuador", no: 72, name: "SR. RICARDO PALMA E HIJA", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0985235681" },
    { list: "ecuador", no: 73, name: "SR. MIGUEL ORMAZA Y SRA.", passes: 2, country: "ECUADOR", excelSent: true, confirmed: null, rawPhone: "0993830293" },
    { list: "ecuador", no: 74, name: "SR. RENNEL COBEÑA SANCHEZ Y SRA.", passes: 2, country: "ECUADOR", excelSent: false, confirmed: null, rawPhone: "0988626083", note: "AMPARITO" },

    // --- LISTA INTERNACIONAL (39) ---
    { list: "internacional", no: 1, name: "SR. CESAR CEDEÑO Y ESPOSA", passes: 2, country: "USA", excelSent: true, confirmed: null, rawPhone: "15514823215" },
    { list: "internacional", no: 2, name: "SRA. DORA CEDEÑO", passes: null, country: "USA", excelSent: true, confirmed: 0, rawPhone: "12018145773" },
    { list: "internacional", no: 3, name: "SRA. CINTHYA ALCIVAR", passes: null, country: "USA", excelSent: true, confirmed: 0, rawPhone: "12016865196" },
    { list: "internacional", no: 4, name: "SR. CARLOS ALCIVAR", passes: null, country: "USA", excelSent: true, confirmed: 0, rawPhone: "12016670360" },
    { list: "internacional", no: 5, name: "SR. JONATHAN CEDEÑO Y SRA.", passes: null, country: "USA", excelSent: true, confirmed: null, rawPhone: "15515560363" },
    { list: "internacional", no: 6, name: "SRA. VANESA CEDEÑO", passes: null, country: "USA", excelSent: true, confirmed: null, rawPhone: "12014012094" },
    { list: "internacional", no: 7, name: "SR. DIEGO RODAS Y SRA.", passes: null, country: "USA", excelSent: true, confirmed: 0, rawPhone: "17862180872" },
    { list: "internacional", no: 8, name: "RAMON Y DANIELA", passes: null, country: "USA", excelSent: true, confirmed: 0, rawPhone: "17866163513" },
    { list: "internacional", no: 9, name: "SRA. DIANELYS RODRIGUEZ Y NANY", passes: null, country: "USA", excelSent: true, confirmed: 0, rawPhone: "17863570292" },
    { list: "internacional", no: 10, name: "SRA. MIGDALIA DELGADO", passes: null, country: "USA", excelSent: true, confirmed: 0, rawPhone: "19548543810" },
    { list: "internacional", no: 11, name: "SR. WALDO RODRIGUEZ", passes: null, country: "USA", excelSent: true, confirmed: 0, rawPhone: "17864453858" },
    { list: "internacional", no: 12, name: "SR. JUAN SOTO Y SRA.", passes: 2, country: "COLOMBIA", excelSent: true, confirmed: 0, rawPhone: "573147761137" },
    { list: "internacional", no: 13, name: "SR. JESUS MOREIRA Y SRA.", passes: 2, country: "USA", excelSent: true, confirmed: null, rawPhone: "17278341834" },
    { list: "internacional", no: 14, name: "SR. FRANCISCO SALCEDO POLANCO Y SRA.", passes: null, country: "USA", excelSent: true, confirmed: 0, rawPhone: "13147557526" },
    { list: "internacional", no: 15, name: "SR. CESAR ALTAMIRANO Y SRA.", passes: null, country: "USA", excelSent: true, confirmed: 0, rawPhone: "12019938551" },
    { list: "internacional", no: 16, name: "SR. VIRGILIO PARDO Y ESPOSA", passes: 2, country: "USA", excelSent: true, confirmed: null, rawPhone: "17863870658" },
    { list: "internacional", no: 17, name: "SR. GUSTAVO VIZCAINO Y ESPOSA", passes: 2, country: "USA", excelSent: true, confirmed: 0, rawPhone: "18625919653" },
    { list: "internacional", no: 18, name: "SR. OSWALDO CHAVEZ Y SRA.", passes: 2, country: "USA", excelSent: true, confirmed: 2, rawPhone: "0960951937" },
    { list: "internacional", no: 19, name: "SR. JAMES FREY Y SRA.", passes: null, country: "USA", excelSent: true, confirmed: 0, rawPhone: "13148189432" },
    { list: "internacional", no: 20, name: "SR. LUKE PARAZYNSKI Y SRA.", passes: null, country: "USA", excelSent: true, confirmed: 0, rawPhone: "13053015856" },
    { list: "internacional", no: 21, name: "SR. CRISTHIAN CHAVEZ Y SRA.", passes: null, country: "RUSIA", excelSent: true, confirmed: 0, rawPhone: "0960561947" },
    { list: "internacional", no: 22, name: "SR. OSWALDO CHAVEZ LOOR", passes: 1, country: "USA", excelSent: true, confirmed: 0, rawPhone: "15122132988" },
    { list: "internacional", no: 23, name: "SR. CARLOS MENA Y SRA.", passes: null, country: "USA", excelSent: true, confirmed: 0, rawPhone: "14079693075" },
    { list: "internacional", no: 24, name: "SR. CRISTHIAN VALENCIA Y SRA.", passes: 2, country: "USA", excelSent: true, confirmed: null, rawPhone: "0991976148" },
    { list: "internacional", no: 25, name: "SR. CRISTIAN MEJIA Y SRA.", passes: null, country: "ESPAÑA", excelSent: true, confirmed: 0, rawPhone: "34604228750" },
    { list: "internacional", no: 26, name: "SRA. ANITA FLORES CHAVEZ", passes: null, country: "ESPAÑA", excelSent: true, confirmed: 0, rawPhone: "34660755910" },
    { list: "internacional", no: 27, name: "SR. DIDIER VUILLET Y SRA.", passes: null, country: "FRANCIA", excelSent: true, confirmed: 0, rawPhone: "33666738128" },
    { list: "internacional", no: 28, name: "SRA. VICKY DONNEYS", passes: null, country: "FRANCIA", excelSent: true, confirmed: 0, rawPhone: "33667302874" },
    { list: "internacional", no: 29, name: "SR. FAUSTO SILVA Y SRA.", passes: null, country: "USA", excelSent: true, confirmed: 0, rawPhone: "17147884593" },
    { list: "internacional", no: 30, name: "SR. VICTOR RODRIGUEZ Y SRA.", passes: 1, country: "USA", excelSent: true, confirmed: 1, rawPhone: "17863068395" },
    { list: "internacional", no: 31, name: "SRA. PATRICIA GARCIA ZAMBRANO", passes: 1, country: "USA", excelSent: true, confirmed: 1, rawPhone: "17049069497" },
    { list: "internacional", no: 32, name: "SRA. OLGA GARCIA DE MATHOS", passes: 1, country: "USA", excelSent: true, confirmed: 1, rawPhone: "" },
    { list: "internacional", no: 33, name: "SR. FRANCISCO LOOR Y SRA.", passes: 2, country: "USA", excelSent: true, confirmed: 2, rawPhone: "17047477749" },
    { list: "internacional", no: 34, name: "SR. JAVIER VERA GARCIA Y SRA.", passes: 2, country: "CHILE", excelSent: true, confirmed: 1, rawPhone: "56987783795" },
    { list: "internacional", no: 35, name: "SR. GALO VERA Y SRA.", passes: 2, country: "USA", excelSent: true, confirmed: 2, rawPhone: "17042144521" },
    { list: "internacional", no: 36, name: "SRA. RIQUELDA VASQUEZ MENDOZA", passes: 1, country: "USA", excelSent: true, confirmed: null, rawPhone: "13374006465" },
    { list: "internacional", no: 37, name: "GUILLERMO PALACIOS Y SRA.", passes: 2, country: "USA", excelSent: true, confirmed: null, rawPhone: "13109410517" },
    { list: "internacional", no: 38, name: "SR. CARLOS FLORES Y SRA.", passes: 2, country: "USA", excelSent: true, confirmed: 2, rawPhone: "13057886807" },
    { list: "internacional", no: 39, name: "SR. MARTIN Y ANA", passes: 2, country: "USA", excelSent: true, confirmed: null, rawPhone: "17864433207" }
  ];

  const guests = RAW_GUESTS.map(function (entry) {
    const prefix = entry.list === "ecuador" ? "ec" : "int";
    const num = String(entry.no).padStart(2, "0");
    const id = `${prefix}-${num}`;
    const filename = `${id}-${slugify(entry.name)}.jpg`;
    return {
      id,
      list: entry.list,
      no: entry.no,
      name: entry.name,
      passes: entry.passes,
      country: entry.country,
      excelSent: Boolean(entry.excelSent),
      confirmed: entry.confirmed,
      rawPhone: entry.rawPhone || "",
      phone: normalizePhone(entry.rawPhone),
      note: entry.note || "",
      imageFile: `assets/invitaciones/${filename}`,
      imageFilename: filename
    };
  });

  return {
    guests,
    normalizePhone,
    slugify
  };
});
