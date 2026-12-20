export type GrammarTaskKind = "choice" | "word_order";

export interface GrammarTaskChoice {
  id: string;
  kind: "choice";
  promptDe: string;
  promptHint: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

export interface GrammarTaskWordOrder {
  id: string;
  kind: "word_order";
  promptDe: string;
  promptHint: string;
  tiles: string[];
  correctOrder: string[];
  acceptedOrders?: string[][];
  explanation: string;
}

export type GrammarTask = GrammarTaskChoice | GrammarTaskWordOrder;

export interface GrammarStationSpec {
  id: string;
  level: number;
  title: string;
  placeName: string;
  topicDe: string;
  topicEn: string;
  accentColor: string;
  x: number;
  z: number;
  passingScore: number;
  isHardcore?: boolean;
  tasks: GrammarTask[];
}

export type PublicGrammarTask =
  | {
      id: string;
      kind: "choice";
      promptDe: string;
      promptHint: string;
      promptHintDe: string;
      options: string[];
    }
  | {
      id: string;
      kind: "word_order";
      promptDe: string;
      promptHint: string;
      promptHintDe: string;
      tiles: string[];
    };

export interface PublicGrammarStation {
  id: string;
  level: number;
  title: string;
  placeName: string;
  topicDe: string;
  topicEn: string;
  accentColor: string;
  x: number;
  z: number;
  passingScore: number;
  isHardcore?: boolean;
  tasks: PublicGrammarTask[];
}

export interface VocabOrbSpec {
  id: string;
  termDe: string;
  meaningEn: string;
  tipDe: string;
  tipEn: string;
}

export const GERMAN_GRAMMAR_STATIONS: GrammarStationSpec[] = [
  {
    id: "lvl-1-artikel",
    level: 1,
    title: "Artikel-Tor",
    placeName: "Clocktower Plaza",
    topicDe: "Bestimmte Artikel: der, die, das",
    topicEn: "Definite Articles (Nominative)",
    accentColor: "#2c7a4b",
    x: 8.5,
    z: -24.5,
    passingScore: 7,
    tasks: [
      {
        id: "l1-t1",
        kind: "choice",
        promptDe: "___ Hund schläft ruhig unter dem Baum.",
        promptHint: "Hund is masculine (m.).",
        options: ["Der", "Die", "Das", "Den"],
        correctAnswer: "Der",
        explanation: "Der Hund is masculine singular in the nominative case -> Der.",
      },
      {
        id: "l1-t2",
        kind: "choice",
        promptDe: "___ Katze trinkt gern frische Milch.",
        promptHint: "Katze is feminine (f.).",
        options: ["Der", "Die", "Das", "Dem"],
        correctAnswer: "Die",
        explanation: "Die Katze is feminine singular in the nominative case -> Die.",
      },
      {
        id: "l1-t3",
        kind: "choice",
        promptDe: "___ Buch liegt auf dem großen Tisch. (bestimmter Artikel)",
        promptHint: "Buch is neuter (n.) — choose the definite article (the).",
        options: ["Der", "Die", "Das", "Ein"],
        correctAnswer: "Das",
        explanation: "Das Buch is neuter singular -> Das (definite article).",
      },
      {
        id: "l1-t4",
        kind: "choice",
        promptDe: "___ Kinder spielen heute auf der Insel.",
        promptHint: "Kinder is plural (Pl.).",
        options: ["Der", "Die", "Das", "Den"],
        correctAnswer: "Die",
        explanation: "In the nominative plural, all nouns take 'die' -> Die Kinder.",
      },
      {
        id: "l1-t5",
        kind: "choice",
        promptDe: "___ Lehrer erklärt die neue Übung.",
        promptHint: "Nouns ending in -er for people are usually masculine.",
        options: ["Der", "Die", "Das", "Dem"],
        correctAnswer: "Der",
        explanation: "Der Lehrer is masculine singular -> Der.",
      },
      {
        id: "l1-t6",
        kind: "choice",
        promptDe: "___ Sonne scheint hell über dem Meer.",
        promptHint: "Sonne ends in -e and is feminine (f.).",
        options: ["Der", "Die", "Das", "Den"],
        correctAnswer: "Die",
        explanation: "Die Sonne is feminine singular -> Die.",
      },
      {
        id: "l1-t7",
        kind: "choice",
        promptDe: "___ Haus hat ein rotes Dach und einen Garten.",
        promptHint: "Haus is neuter (n.).",
        options: ["Der", "Die", "Das", "Dem"],
        correctAnswer: "Das",
        explanation: "Das Haus is neuter singular -> Das.",
      },
      {
        id: "l1-t8",
        kind: "choice",
        promptDe: "___ Mädchen liest ein spannendes Heft.",
        promptHint: "All nouns ending in -chen are neuter!",
        options: ["Der", "Die", "Das", "Den"],
        correctAnswer: "Das",
        explanation: "Even though it refers to a girl, -chen makes 'Mädchen' neuter -> Das Mädchen.",
      },
      {
        id: "l1-t9",
        kind: "choice",
        promptDe: "___ Bäume im Park sind im Frühling grün.",
        promptHint: "Bäume is plural (der Baum -> die Bäume).",
        options: ["Der", "Die", "Das", "Dem"],
        correctAnswer: "Die",
        explanation: "All plural nouns take 'die' in the nominative -> Die Bäume.",
      },
      {
        id: "l1-t10",
        kind: "word_order",
        promptDe: "Ordne den Satz mit richtigem Artikel:",
        promptHint: "Artikel + Nomen + Verb + Ort.",
        tiles: ["liegt", "Das", "Handy", "dem", "Tisch.", "auf"],
        correctOrder: ["Das", "Handy", "liegt", "auf", "dem", "Tisch."],
        explanation: "Das Handy (subject) + liegt (verb) + auf dem Tisch.",
      },
    ],
  },
  {
    id: "lvl-2-verben",
    level: 2,
    title: "Verb-Bäckerei",
    placeName: "Windmill Bakery",
    topicDe: "Verben im Präsens",
    topicEn: "Present Tense Verb Conjugation",
    accentColor: "#d96b43",
    x: -30.0,
    z: -6.5,
    passingScore: 7,
    tasks: [
      {
        id: "l2-t1",
        kind: "choice",
        promptDe: "Du ___ heute Morgen frische Brötchen.",
        promptHint: "Infinitiv: kaufen (2. Person Singular)",
        options: ["kaufe", "kaufst", "kauft", "kaufen"],
        correctAnswer: "kaufst",
        explanation: "With 'du', regular verbs take the ending -st -> du kaufst.",
      },
      {
        id: "l2-t2",
        kind: "choice",
        promptDe: "Lukas ___ ein großes Stück Apfelkuchen.",
        promptHint: "Infinitiv: essen (Vokalwechsel e -> i)",
        options: ["esst", "essen", "isst", "esse"],
        correctAnswer: "isst",
        explanation: "'essen' changes its stem vowel e -> i for er/sie/es -> Lukas isst.",
      },
      {
        id: "l2-t3",
        kind: "choice",
        promptDe: "Wir ___ nach der Schule eine Tasse Tee.",
        promptHint: "Infinitiv: trinken (1. Person Plural)",
        options: ["trinkst", "trinkt", "trinke", "trinken"],
        correctAnswer: "trinken",
        explanation: "For 'wir' and 'sie/Sie', the verb keeps the -en infinitive form -> wir trinken.",
      },
      {
        id: "l2-t4",
        kind: "choice",
        promptDe: "Ihr ___ schon richtig gut Deutsch!",
        promptHint: "Infinitiv: sprechen (2. Person Plural)",
        options: ["spricht", "sprecht", "sprechen", "sprichst"],
        correctAnswer: "sprecht",
        explanation: "Watch out: 'ihr' does NOT take a stem vowel change -> ihr sprecht.",
      },
      {
        id: "l2-t5",
        kind: "choice",
        promptDe: "Ich ___ am Wochenende gern mit Freunden.",
        promptHint: "Infinitiv: spielen (1. Person Singular)",
        options: ["spiele", "spielst", "spielt", "spielen"],
        correctAnswer: "spiele",
        explanation: "With 'ich', regular verbs end in -e -> ich spiele.",
      },
      {
        id: "l2-t6",
        kind: "choice",
        promptDe: "Maya ___ mit dem Fahrrad zur Bäckerei.",
        promptHint: "Infinitiv: fahren (Umlaut a -> ä)",
        options: ["fahrt", "fahre", "fährt", "fährst"],
        correctAnswer: "fährt",
        explanation: "'fahren' takes an umlaut (a -> ä) in 3rd person singular -> Maya fährt.",
      },
      {
        id: "l2-t7",
        kind: "choice",
        promptDe: "Wann ___ du normalerweise dein Zimmer auf?",
        promptHint: "Infinitiv: aufräumen (2. Person Singular, trennbar)",
        options: ["räumst", "räume", "räumt", "räumen"],
        correctAnswer: "räumst",
        explanation: "Question with 'du': verb takes -st while prefix 'auf' goes to the end -> räumst ... auf.",
      },
      {
        id: "l2-t8",
        kind: "choice",
        promptDe: "Meine Eltern ___ jeden Morgen Kaffee.",
        promptHint: "Subjekt: meine Eltern (3. Person Plural)",
        options: ["kocht", "koche", "kochst", "kochen"],
        correctAnswer: "kochen",
        explanation: "Plural subjects ('meine Eltern' = sie Pl.) take -en -> kochen.",
      },
      {
        id: "l2-t9",
        kind: "choice",
        promptDe: "Tom ___ am liebsten spannende Comics.",
        promptHint: "Infinitiv: lesen (Vokalwechsel e -> ie)",
        options: ["lest", "liest", "lese", "lesen"],
        correctAnswer: "liest",
        explanation: "'lesen' changes e -> ie in 3rd person singular -> Tom liest.",
      },
      {
        id: "l2-t10",
        kind: "word_order",
        promptDe: "Ordne den Aussagesatz im Präsens:",
        promptHint: "Subjekt + Verb (Pos. 2) + Zeit + Objekt.",
        tiles: ["backt", "Morgen", "Die", "Bäckerin", "jeden", "Brot."],
        correctOrder: ["Die", "Bäckerin", "backt", "jeden", "Morgen", "Brot."],
        explanation: "'Die Bäckerin' + 'backt' (verb in position 2) + 'jeden Morgen Brot.'",
      },
    ],
  },
  {
    id: "lvl-3-akkusativ",
    level: 3,
    title: "Fälle-Bibliothek",
    placeName: "Matcha Bookshop",
    topicDe: "Nominativ & Akkusativ",
    topicEn: "Direct Object Case (Akkusativ)",
    accentColor: "#2589a8",
    x: 27.5,
    z: 14.5,
    passingScore: 7,
    tasks: [
      {
        id: "l3-t1",
        kind: "choice",
        promptDe: "Ich lese heute ___ spannenden Roman.",
        promptHint: "der Roman -> Akkusativ maskulin (unbestimmt)",
        options: ["ein", "eine", "einen", "einem"],
        correctAnswer: "einen",
        explanation: "Masculine nouns change to 'den / einen / keinen' in the accusative -> einen Roman.",
      },
      {
        id: "l3-t2",
        kind: "choice",
        promptDe: "Anna sucht ___ blauen Kugelschreiber.",
        promptHint: "der Kugelschreiber -> Akkusativ maskulin (bestimmt)",
        options: ["der", "den", "dem", "das"],
        correctAnswer: "den",
        explanation: "Direct object after 'suchen' requires accusative: der -> den.",
      },
      {
        id: "l3-t3",
        kind: "choice",
        promptDe: "Leider habe ich heute ___ Zeit für das Spiel.",
        promptHint: "die Zeit -> Akkusativ feminin",
        options: ["kein", "keinen", "keine", "keiner"],
        correctAnswer: "keine",
        explanation: "Feminine nouns stay 'die / eine / keine' in the accusative -> keine Zeit.",
      },
      {
        id: "l3-t4",
        kind: "word_order",
        promptDe: "Bilde den Satz im Akkusativ:",
        promptHint: "Subjekt + Verb + Akkusativobjekt",
        tiles: ["kauft", "Mein", "einen", "Bruder", "neuen", "Rucksack."],
        correctOrder: ["Mein", "Bruder", "kauft", "einen", "neuen", "Rucksack."],
        explanation: "Subject 'Mein Bruder' + verb in position 2 'kauft' + accusative 'einen neuen Rucksack.'",
      },
      {
        id: "l3-t5",
        kind: "choice",
        promptDe: "Wir brauchen für die Party ___ großen Tisch.",
        promptHint: "der Tisch + brauchen (immer Akkusativ)",
        options: ["ein", "eine", "einen", "einem"],
        correctAnswer: "einen",
        explanation: "'brauchen' takes a direct accusative object: der Tisch -> einen großen Tisch.",
      },
      {
        id: "l3-t6",
        kind: "choice",
        promptDe: "Jonas findet ___ Wörterbuch im Regal nicht.",
        promptHint: "das Wörterbuch (neutrum im Akkusativ)",
        options: ["der", "den", "das", "dem"],
        correctAnswer: "das",
        explanation: "Neuter nouns stay 'das' in the accusative -> das Wörterbuch.",
      },
      {
        id: "l3-t7",
        kind: "choice",
        promptDe: "Hast du ___ Bleistift für mich?",
        promptHint: "der Bleistift -> Akkusativ maskulin",
        options: ["ein", "einen", "einem", "eine"],
        correctAnswer: "einen",
        explanation: "'haben' requires the accusative case: der Bleistift -> einen Bleistift.",
      },
      {
        id: "l3-t8",
        kind: "choice",
        promptDe: "Sie besuchen am Samstag ___ alte Bibliothek.",
        promptHint: "die Bibliothek -> Akkusativ feminin",
        options: ["der", "die", "den", "das"],
        correctAnswer: "die",
        explanation: "Feminine articles stay 'die' in the accusative -> die alte Bibliothek.",
      },
      {
        id: "l3-t9",
        kind: "choice",
        promptDe: "Im Museum gibt es ___ Roboter aus Holz.",
        promptHint: "'es gibt' verlangt immer den Akkusativ (der Roboter).",
        options: ["ein", "einen", "einem", "einer"],
        correctAnswer: "einen",
        explanation: "'es gibt' always triggers the accusative -> einen Roboter.",
      },
      {
        id: "l3-t10",
        kind: "word_order",
        promptDe: "Bilde eine Frage im Akkusativ:",
        promptHint: "Verb auf Position 1 + Subjekt + Akkusativobjekt?",
        tiles: ["den", "Siehst", "grünen", "du", "Ball?"],
        correctOrder: ["Siehst", "du", "den", "grünen", "Ball?"],
        explanation: "Yes/no question: Verb first ('Siehst') + 'du' + accusative ('den grünen Ball?').",
      },
    ],
  },
  {
    id: "lvl-4-dativ",
    level: 4,
    title: "Dativ-Garten",
    placeName: "Botanical Gazebo",
    topicDe: "Dativ & Präpositionen",
    topicEn: "Dative Case (mit, zu, helfen, gehören)",
    accentColor: "#7c5cdb",
    x: 38.5,
    z: 21.5,
    passingScore: 7,
    tasks: [
      {
        id: "l4-t1",
        kind: "choice",
        promptDe: "Wir fahren jeden Tag mit ___ Bus zur Schule.",
        promptHint: "der Bus + Präposition 'mit' (immer Dativ)",
        options: ["der", "den", "dem", "das"],
        correctAnswer: "dem",
        explanation: "'mit' always requires the dative case: der Bus -> mit dem Bus.",
      },
      {
        id: "l4-t2",
        kind: "choice",
        promptDe: "Das rote Fahrrad gehört ___ kleinen Schwester.",
        promptHint: "meine Schwester + Verb 'gehören' (Dativ)",
        options: ["meine", "meiner", "meinen", "meinem"],
        correctAnswer: "meiner",
        explanation: "Feminine dative changes 'meine' to 'meiner' -> gehört meiner kleinen Schwester.",
      },
      {
        id: "l4-t3",
        kind: "choice",
        promptDe: "Tim hilft ___ Kindern beim Pflanzen der Blumen.",
        promptHint: "die Kinder (Plural) + Verb 'helfen' (Dativ)",
        options: ["die", "der", "dem", "den"],
        correctAnswer: "den",
        explanation: "In dative plural, the article becomes 'den' and nouns add -n -> den Kindern.",
      },
      {
        id: "l4-t4",
        kind: "choice",
        promptDe: "Am Nachmittag gehe ich zu ___ Bibliothek.",
        promptHint: "die Bibliothek + Präposition 'zu' (Dativ)",
        options: ["der", "die", "dem", "den"],
        correctAnswer: "der",
        explanation: "'zu' always takes the dative case: die Bibliothek -> zu der (zur) Bibliothek.",
      },
      {
        id: "l4-t5",
        kind: "choice",
        promptDe: "Nach ___ Unterricht treffen wir uns im Garten.",
        promptHint: "der Unterricht + Präposition 'nach' (Dativ)",
        options: ["der", "den", "dem", "des"],
        correctAnswer: "dem",
        explanation: "'nach' is a dative preposition: der Unterricht -> nach dem Unterricht.",
      },
      {
        id: "l4-t6",
        kind: "choice",
        promptDe: "Die Jacke passt ___ Freund leider nicht.",
        promptHint: "mein Freund + Verb 'passen' (Dativ maskulin)",
        options: ["meinen", "mein", "meiner", "meinem"],
        correctAnswer: "meinem",
        explanation: "With 'passen', masculine dative uses -em -> meinem Freund.",
      },
      {
        id: "l4-t7",
        kind: "choice",
        promptDe: "Seit ___ Jahr wohnt Lea auf GeminIsland.",
        promptHint: "das Jahr + Präposition 'seit' (Dativ neutrum)",
        options: ["ein", "eine", "einem", "einen"],
        correctAnswer: "einem",
        explanation: "'seit' requires the dative case: das Jahr -> seit einem Jahr.",
      },
      {
        id: "l4-t8",
        kind: "choice",
        promptDe: "Die Blumen gefallen ___ Großmutter sehr gut.",
        promptHint: "die Großmutter + Verb 'gefallen' (Dativ)",
        options: ["der", "die", "dem", "den"],
        correctAnswer: "der",
        explanation: "'gefallen' takes a dative object: die Großmutter -> der Großmutter.",
      },
      {
        id: "l4-t9",
        kind: "choice",
        promptDe: "Bei ___ Wetter spielen wir lieber draußen.",
        promptHint: "das Wetter + Präposition 'bei' (Dativ)",
        options: ["dieses", "diesen", "dieser", "diesem"],
        correctAnswer: "diesem",
        explanation: "'bei' always takes dative: das Wetter -> bei diesem Wetter.",
      },
      {
        id: "l4-t10",
        kind: "word_order",
        promptDe: "Bilde den Dativsatz mit 'danken':",
        promptHint: "Subjekt + dankt + Dativobjekt + Art.",
        tiles: ["dem", "Der", "Trainer", "Sportler", "dankt", "freundlich."],
        correctOrder: ["Der", "Sportler", "dankt", "dem", "Trainer", "freundlich."],
        acceptedOrders: [["Der", "Trainer", "dankt", "dem", "Sportler", "freundlich."]],
        explanation: "'danken' requires a dative object -> Der Sportler dankt dem Trainer freundlich.",
      },
    ],
  },
  {
    id: "lvl-5-perfekt",
    level: 5,
    title: "Perfekt-Hügel",
    placeName: "Lighthouse Observatory",
    topicDe: "Perfekt mit haben & sein",
    topicEn: "Conversational Past Tense (Perfekt)",
    accentColor: "#2b63c9",
    x: -14.5,
    z: 36.5,
    passingScore: 7,
    tasks: [
      {
        id: "l5-t1",
        kind: "choice",
        promptDe: "Gestern ___ wir lange am Strand gespielt.",
        promptHint: "Hilfsverb für 'spielen' (Aktivität ohne Ortswechsel)",
        options: ["sind", "haben", "seid", "hat"],
        correctAnswer: "haben",
        explanation: "With 'wir' and activities like 'spielen', use 'haben' -> wir haben gespielt.",
      },
      {
        id: "l5-t2",
        kind: "choice",
        promptDe: "Am Sonntag ___ Sofia sehr früh nach Hause gegangen.",
        promptHint: "'gehen' drückt eine Bewegung aus -> Hilfsverb 'sein'",
        options: ["hat", "ist", "hatte", "wird"],
        correctAnswer: "ist",
        explanation: "Verbs of movement take 'sein' in the Perfekt -> Sofia ist gegangen.",
      },
      {
        id: "l5-t3",
        kind: "choice",
        promptDe: "Hast du die wichtige E-Mail schon ___?",
        promptHint: "Partizip II von 'schreiben'",
        options: ["geschreibt", "schrieben", "geschrieben", "schreibst"],
        correctAnswer: "geschrieben",
        explanation: "'schreiben' is irregular -> Partizip II is 'geschrieben'.",
      },
      {
        id: "l5-t4",
        kind: "choice",
        promptDe: "Mein Onkel hat heute eine leckere Suppe ___.",
        promptHint: "Partizip II von 'kochen' (regelmäßig)",
        options: ["gekocht", "gekochen", "kocht", "gekochte"],
        correctAnswer: "gekocht",
        explanation: "Regular verbs form Partizip II with ge- + stem + -t -> gekocht.",
      },
      {
        id: "l5-t5",
        kind: "choice",
        promptDe: "Im Sommer ___ unsere Klasse in die Berge gefahren.",
        promptHint: "Ortswechsel mit 'fahren' -> Hilfsverb 'sein' (3. Person Sg.)",
        options: ["hat", "ist", "sind", "haben"],
        correctAnswer: "ist",
        explanation: "'unsere Klasse' is singular and 'fahren' shows movement -> ist gefahren.",
      },
      {
        id: "l5-t6",
        kind: "choice",
        promptDe: "Max hat seinen Schlüssel leider im Bus ___.",
        promptHint: "Partizip II von 'vergessen' (untrennbares Präfix ver-)",
        options: ["gevergessen", "vergessen", "vergesst", "vergaß"],
        correctAnswer: "vergessen",
        explanation: "Verbs with inseparable prefixes like ver- never add ge- -> vergessen.",
      },
      {
        id: "l5-t7",
        kind: "choice",
        promptDe: "Wann ___ ihr gestern Abend eingeschlafen?",
        promptHint: "'einschlafen' zeigt einen Zustandswechsel -> 'sein' (ihr)",
        options: ["habt", "seid", "sind", "hat"],
        correctAnswer: "seid",
        explanation: "Changes of state ('einschlafen') use 'sein': ihr seid eingeschlafen.",
      },
      {
        id: "l5-t8",
        kind: "choice",
        promptDe: "Wir haben am Samstag die ganze Insel ___.",
        promptHint: "Partizip II von 'fotografieren' (-ieren)",
        options: ["gefotografiert", "fotografiert", "fotografieren", "gefotografieren"],
        correctAnswer: "fotografiert",
        explanation: "Verbs ending in -ieren take NO ge- prefix -> fotografiert.",
      },
      {
        id: "l5-t9",
        kind: "choice",
        promptDe: "Der kleine Frosch ___ hoch auf den Stein gesprungen.",
        promptHint: "'springen' ist eine Bewegung -> Hilfsverb 'sein'",
        options: ["hat", "ist", "sind", "haben"],
        correctAnswer: "ist",
        explanation: "'springen' expresses movement from one place to another -> ist gesprungen.",
      },
      {
        id: "l5-t10",
        kind: "word_order",
        promptDe: "Ordne den Perfektsatz (Satzklammer!):",
        promptHint: "Subjekt + Hilfsverb (Pos. 2) + ... + Partizip II (Ende).",
        tiles: ["ein", "gesungen.", "haben", "Wir", "Lied", "zusammen"],
        correctOrder: ["Wir", "haben", "zusammen", "ein", "Lied", "gesungen."],
        acceptedOrders: [["Wir", "haben", "ein", "Lied", "zusammen", "gesungen."]],
        explanation: "In Perfekt, the auxiliary verb sits in position 2 ('haben') and Partizip II goes at the very end ('gesungen.').",
      },
    ],
  },
  {
    id: "lvl-6-nebensaetze",
    level: 6,
    title: "Satzbau-Rampe",
    placeName: "Skyline Launchpad",
    topicDe: "Nebensätze mit weil, dass & wenn",
    topicEn: "Subordinate Clauses (Verb-End Rule)",
    accentColor: "#d6456b",
    x: 4.5,
    z: 44.0,
    passingScore: 7,
    tasks: [
      {
        id: "l6-t1",
        kind: "choice",
        promptDe: "Ich lerne fleißig Deutsch, ___ ich nach Wien reisen möchte.",
        promptHint: "Grund angeben -> kausale Konjunktion",
        options: ["weil", "und", "aber", "oder"],
        correctAnswer: "weil",
        explanation: "'weil' gives a reason and pushes the conjugated verb to the end -> weil ich ... möchte.",
      },
      {
        id: "l6-t2",
        kind: "choice",
        promptDe: "Meine Lehrerin sagt, dass wir heute das Finale ___.",
        promptHint: "Im 'dass'-Satz steht das konjugierte Verb ganz am Ende.",
        options: ["schaffen", "schafft", "schaffe", "schaffst"],
        correctAnswer: "schaffen",
        explanation: "'wir' requires -en -> dass wir heute das Finale schaffen.",
      },
      {
        id: "l6-t3",
        kind: "choice",
        promptDe: "___ die Sonne scheint, springen alle Kinder in den Pool. (Zeit/Bedingung)",
        promptHint: "Bedingung / Zeit ('whenever / if' — nicht Grund!)",
        options: ["Wenn", "Weil", "Dass", "Denn"],
        correctAnswer: "Wenn",
        explanation: "'Wenn' introduces a condition or time clause ('when / whenever'), not a reason.",
      },
      {
        id: "l6-t4",
        kind: "choice",
        promptDe: "Leo weiß, ___ das Museum am Montag geschlossen ist.",
        promptHint: "Indirekte Aussage nach 'wissen'",
        options: ["wenn", "dass", "weil", "obwohl"],
        correctAnswer: "dass",
        explanation: "'dass' (that) introduces a statement clause -> Leo weiß, dass ...",
      },
      {
        id: "l6-t5",
        kind: "choice",
        promptDe: "Wir bleiben zu Hause, ___ es draußen stark regnet.",
        promptHint: "Grund mit Verb am Satzende",
        options: ["denn", "weil", "aber", "sondern"],
        correctAnswer: "weil",
        explanation: "Because 'regnet' is at the end of the clause, use subordinating conjunction 'weil' (not 'denn').",
      },
      {
        id: "l6-t6",
        kind: "choice",
        promptDe: "___ du willst, können wir nach dem Training ein Eis essen.",
        promptHint: "Bedingung mit Verb am Ende des Nebensatzes",
        options: ["Dass", "Wenn", "Weil", "Denn"],
        correctAnswer: "Wenn",
        explanation: "'Wenn du willst' means 'If you want'. Notice 'willst' moves to the end!",
      },
      {
        id: "l6-t7",
        kind: "choice",
        promptDe: "Ich bin sicher, dass Mia den ersten Preis ___.",
        promptHint: "Verbform für 'Mia' (3. Person Sg.) am Ende des Nebensatzes",
        options: ["gewinnen", "gewinnst", "gewinnt", "gewinne"],
        correctAnswer: "gewinnt",
        explanation: "3rd person singular 'Mia' takes -t at the end of the dass-clause -> gewinnt.",
      },
      {
        id: "l6-t8",
        kind: "choice",
        promptDe: "Tom trägt eine Jacke, obwohl die Sonne heute ___.",
        promptHint: "Gegensatz + Verb am Ende ('scheinen')",
        options: ["scheint", "scheinen", "scheinst", "scheine"],
        correctAnswer: "scheint",
        explanation: "'die Sonne' is 3rd person singular -> obwohl die Sonne heute scheint.",
      },
      {
        id: "l6-t9",
        kind: "word_order",
        promptDe: "Ordne den Nebensatz mit 'weil' (Verb ans Ende!):",
        promptHint: "weil + Subjekt + ... + Verb am Ende.",
        tiles: ["ich", "weil", "morgen", "frei", "habe."],
        correctOrder: ["weil", "ich", "morgen", "frei", "habe."],
        explanation: "After 'weil', the conjugated verb ('habe.') must jump to the very end!",
      },
      {
        id: "l6-t10",
        kind: "word_order",
        promptDe: "Ordne den Nebensatz mit 'dass':",
        promptHint: "dass + Subjekt + Objekt/Adjektiv + konjugiertes Verb.",
        tiles: ["Team", "dass", "heute", "unser", "stark", "spielt."],
        correctOrder: ["dass", "unser", "Team", "heute", "stark", "spielt."],
        acceptedOrders: [["dass", "heute", "unser", "Team", "stark", "spielt."]],
        explanation: "After 'dass', the conjugated verb ('spielt.') moves to the end of the clause.",
      },
    ],
  },
  {
    id: "lvl-7-meister-hardcore",
    level: 7,
    title: "Meister-Gauntlet",
    placeName: "Obsidian Caldera",
    topicDe: "Hardcore-Mix: Fälle, Perfekt & Nebensätze",
    topicEn: "Hardcore Mix: Cases, Past & Clauses",
    accentColor: "#f97316",
    x: 0.0,
    z: 62.0,
    passingScore: 7,
    isHardcore: true,
    tasks: [
      {
        id: "l7-t1",
        kind: "choice",
        promptDe: "Trotz ___ starken Windes balanciert Mira sicher über den Balken.",
        promptHint: "Wechsel/Fälle: 'mit' vs. 'trotz' (Genitiv maskulin: der Wind -> des Windes)",
        options: ["des", "dem", "den", "der"],
        correctAnswer: "des",
        explanation: "'trotz' takes the genitive case: der Wind -> trotz des starken Windes.",
      },
      {
        id: "l7-t2",
        kind: "choice",
        promptDe: "Wir legen das Seil auf ___ schmalen Stein vor dem Laser.",
        promptHint: "Wechselpräposition 'auf' + Richtung (Wohin?) -> Akkusativ maskulin",
        options: ["der", "dem", "den", "des"],
        correctAnswer: "den",
        explanation: "'legen' indicates movement/direction (Wohin?) -> accusative masculine: auf den schmalen Stein.",
      },
      {
        id: "l7-t3",
        kind: "choice",
        promptDe: "Die goldene Krone liegt sicher auf ___ höchsten Turm.",
        promptHint: "Wechselpräposition 'auf' + Ort (Wo?) -> Dativ maskulin",
        options: ["den", "dem", "der", "des"],
        correctAnswer: "dem",
        explanation: "'liegen' indicates a static location (Wo?) -> dative masculine: auf dem höchsten Turm.",
      },
      {
        id: "l7-t4",
        kind: "choice",
        promptDe: "Nachdem alle gestartet ___, sprintet das ganze Team los.",
        promptHint: "'starten' mit Ortswechsel/Beginn -> Perfekt mit 'sein' (Plural) am Ende!",
        options: ["haben", "sind", "seid", "waren"],
        correctAnswer: "sind",
        explanation: "With 'alle' (plural) and 'starten' in Perfekt, use 'sind' at the end of the 'nachdem' clause.",
      },
      {
        id: "l7-t5",
        kind: "choice",
        promptDe: "Der Trainer hilft ___ schnellen Läuferinnen vor dem Finale.",
        promptHint: "'helfen' verlangt Dativ Plural (die Läuferinnen -> den Läuferinnen)",
        options: ["die", "der", "dem", "den"],
        correctAnswer: "den",
        explanation: "'helfen' always takes dative; dative plural article is 'den' -> den schnellen Läuferinnen.",
      },
      {
        id: "l7-t6",
        kind: "choice",
        promptDe: "Er hat das schwierige Rätsel in drei Sekunden ___.",
        promptHint: "Partizip II von 'entschärfen' (untrennbare Vorsilbe ent-)",
        options: ["geentschärft", "entschärft", "entschärfen", "entscharft"],
        correctAnswer: "entschärft",
        explanation: "Verbs with inseparable prefix 'ent-' never take 'ge-' -> entschärft.",
      },
      {
        id: "l7-t7",
        kind: "choice",
        promptDe: "Ich frage mich, ___ wir diesen Hardcore-Parcours schaffen.",
        promptHint: "Indirekte Ja/Nein-Frage -> Konjunktion 'ob'",
        options: ["dass", "weil", "ob", "denn"],
        correctAnswer: "ob",
        explanation: "'ob' (whether/if) introduces an indirect yes/no question with the verb at the end.",
      },
      {
        id: "l7-t8",
        kind: "choice",
        promptDe: "___ du über die Laser springst, achte auf das richtige Timing!",
        promptHint: "Zeitlicher Nebensatz ('before') mit Verb am Ende",
        options: ["Bevor", "Denn", "Aber", "Sondern"],
        correctAnswer: "Bevor",
        explanation: "'Bevor' (before) is a subordinating conjunction that sends the verb ('springst') to the end.",
      },
      {
        id: "l7-t9",
        kind: "word_order",
        promptDe: "Ordne den Nebensatz mit 'obwohl' (Verb ans Ende!):",
        promptHint: "obwohl + Subjekt + Objekt/Adjektiv + konjugiertes Verb.",
        tiles: ["schmal", "obwohl", "der", "sehr", "Balken", "ist."],
        correctOrder: ["obwohl", "der", "Balken", "sehr", "schmal", "ist."],
        explanation: "After 'obwohl', the conjugated verb ('ist.') moves to the very end of the clause.",
      },
      {
        id: "l7-t10",
        kind: "word_order",
        promptDe: "Ordne den Final-Satz im Perfekt (Satzklammer!):",
        promptHint: "Subjekt + Hilfsverb (Pos. 2) + Objekt + Partizip II (Ende).",
        tiles: ["gemeistert.", "Wir", "den", "haben", "Gauntlet", "schweren"],
        correctOrder: ["Wir", "haben", "den", "schweren", "Gauntlet", "gemeistert."],
        explanation: "Main clause Perfekt: 'Wir' + 'haben' (Pos. 2) + accusative object + 'gemeistert.' at the end.",
      },
    ],
  },
];

export const VOCAB_ORBS_BY_LEVEL: Record<number, VocabOrbSpec[]> = {
  1: [
    {
      id: "vo-l1-1",
      termDe: "das Mädchen (-chen)",
      meaningEn: "the girl (always neuter!)",
      tipDe: "Merkregel: Nomen auf -chen oder -lein sind IMMER neutral (das).",
      tipEn: "Rule: Nouns ending in -chen or -lein always take 'das'.",
    },
    {
      id: "vo-l1-2",
      termDe: "der Lehrer / die Sonne",
      meaningEn: "the teacher / the sun",
      tipDe: "Tipp: Personen auf -er sind meist maskulin (der), Wörter auf -e oft feminin (die).",
      tipEn: "Tip: People in -er are usually masculine (der); words in -e often take 'die'.",
    },
    {
      id: "vo-l1-3",
      termDe: "die Kinder / die Bäume",
      meaningEn: "the children / the trees",
      tipDe: "Merkregel: Im Plural haben alle Nomen im Nominativ den Artikel ‚die‘.",
      tipEn: "Rule: All plural nouns take 'die' in the nominative case.",
    },
  ],
  2: [
    {
      id: "vo-l2-1",
      termDe: "essen → er isst",
      meaningEn: "to eat → he eats",
      tipDe: "Vokalwechsel: Bei du und er/sie/es wird kurzes e oft zu i (du isst, er isst).",
      tipEn: "Vowel shift: Short e → i for du and er/sie/es (du isst, er isst).",
    },
    {
      id: "vo-l2-2",
      termDe: "fahren → sie fährt",
      meaningEn: "to drive → she drives",
      tipDe: "Umlaut-Check: ‚fahren‘ bekommt bei du und er/sie/es ein ä, aber bei ‚ihr fahrt‘ nicht!",
      tipEn: "Umlaut check: 'fahren' takes ä for du and er/sie/es, never for 'ihr'.",
    },
    {
      id: "vo-l2-3",
      termDe: "aufräumen → räumst auf",
      meaningEn: "to tidy up → you tidy up",
      tipDe: "Trennbares Verb: Das Präfix ‚auf‘ wandert im Aussagesatz ganz ans Ende.",
      tipEn: "Separable verb: The prefix 'auf' jumps to the end of the main clause.",
    },
  ],
  3: [
    {
      id: "vo-l3-1",
      termDe: "der → den / einen",
      meaningEn: "Direct object masculine shift",
      tipDe: "Akkusativ-Signal: Nur maskulin ändert sich (der → den, ein → einen, kein → keinen)!",
      tipEn: "Accusative signal: Only masculine changes (der → den, ein → einen)!",
    },
    {
      id: "vo-l3-2",
      termDe: "es gibt + Akkusativ",
      meaningEn: "there is / there are + Akkusativ",
      tipDe: "Merkregel: Nach ‚es gibt‘, ‚haben‘, ‚brauchen‘ und ‚suchen‘ steht fast immer der Akkusativ.",
      tipEn: "Rule: After 'es gibt', 'haben', 'brauchen', and 'suchen', use the accusative.",
    },
    {
      id: "vo-l3-3",
      termDe: "das Wörterbuch",
      meaningEn: "the dictionary (stays 'das')",
      tipDe: "Tipp: ‚die‘ und ‚das‘ bleiben im Akkusativ genau gleich!",
      tipEn: "Tip: Feminine 'die' and neuter 'das' stay identical in the accusative!",
    },
  ],
  4: [
    {
      id: "vo-l4-1",
      termDe: "mit, nach, seit, zu, bei",
      meaningEn: "Core Dative Prepositions",
      tipDe: "Dativ-Eselsbrücke: mit, nach, seit, von, zu, aus, bei verlangen IMMER den Dativ!",
      tipEn: "Memory tip: mit, nach, seit, von, zu, aus, bei ALWAYS trigger the dative!",
    },
    {
      id: "vo-l4-2",
      termDe: "helfen · danken · gefallen",
      meaningEn: "Dative Verbs",
      tipDe: "Dativ-Verben: helfen, gehören, danken, passen und gefallen stehen mit dem Dativ.",
      tipEn: "Dative verbs: helfen, gehören, danken, passen, and gefallen take a dative object.",
    },
    {
      id: "vo-l4-3",
      termDe: "den Kindern (-n im Plural)",
      meaningEn: "the children (dative plural +n)",
      tipDe: "Dativ-Plural: Artikel ‚den‘ + meist ein ‚-n‘ ans Nomen hängen (den Kindern).",
      tipEn: "Dative plural uses 'den' and adds -n to most nouns (den Kindern).",
    },
  ],
  5: [
    {
      id: "vo-l5-1",
      termDe: "sein: gehen, fahren, springen",
      meaningEn: "Movement verbs take 'sein'",
      tipDe: "Perfekt mit ‚sein‘: Bewegung von A nach B oder Zustandswechsel (einschlafen)!",
      tipEn: "Perfekt with 'sein': Movement A→B or state changes (einschlafen)!",
    },
    {
      id: "vo-l5-2",
      termDe: "vergessen · fotografiert",
      meaningEn: "No 'ge-' with ver- or -ieren",
      tipDe: "Kein ge-: Verben mit ver-/be-/er- und Verben auf -ieren bekommen KEIN ‚ge-‘!",
      tipEn: "No ge-: Verbs with ver-/be-/er- or ending in -ieren never take 'ge-'!",
    },
    {
      id: "vo-l5-3",
      termDe: "Satzklammer im Perfekt",
      meaningEn: "Auxiliary Pos. 2 · Partizip II End",
      tipDe: "Satzbau: Hilfsverb (haben/sein) auf Position 2, Partizip II ganz ans Satzende!",
      tipEn: "Word order: Auxiliary verb at position 2, Partizip II at the very end!",
    },
  ],
  6: [
    {
      id: "vo-l6-1",
      termDe: "weil / dass / wenn → Verb Ende",
      meaningEn: "Subordinating conjunctions kick verb to end",
      tipDe: "Nebensatz-Regel: Nach ‚weil‘, ‚dass‘, ‚wenn‘, ‚obwohl‘ steht das konjugierte Verb am Ende!",
      tipEn: "Subordinate rule: 'weil', 'dass', 'wenn', 'obwohl' push the conjugated verb to the end!",
    },
    {
      id: "vo-l6-2",
      termDe: "weil vs. denn",
      meaningEn: "Verb at end (weil) vs. Pos. 2 (denn)",
      tipDe: "Vergleich: ‚denn‘ lässt das Verb auf Position 2; ‚weil‘ schickt das Verb ans Satzende.",
      tipEn: "'denn' keeps verb at pos. 2; 'weil' kicks the conjugated verb to the end.",
    },
    {
      id: "vo-l6-3",
      termDe: "obwohl (Konzessiv)",
      meaningEn: "although (contrast clause)",
      tipDe: "‚obwohl‘ drückt einen Gegensatz aus und leitet ebenfalls einen Verb-Ende-Nebensatz ein.",
      tipEn: "'obwohl' expresses contrast and also pushes the verb to the end.",
    },
  ],
  7: [
    {
      id: "vo-l7-1",
      termDe: "Wohin? (Akk.) vs. Wo? (Dat.)",
      meaningEn: "Direction (Accusative) vs. Location (Dative)",
      tipDe: "Wechselpräpositionen (auf, in, an): Bewegung/Wohin → Akkusativ (den); Ort/Wo → Dativ (dem)!",
      tipEn: "Two-way prepositions: Movement/Wohin → Accusative (den); Static/Wo → Dative (dem)!",
    },
    {
      id: "vo-l7-2",
      termDe: "ob · bevor · nachdem → Verb Ende",
      meaningEn: "Advanced subordinate conjunctions",
      tipDe: "Profi-Regel: Auch ‚ob‘, ‚bevor‘ und ‚nachdem‘ schicken das konjugierte Verb ans Satzende.",
      tipEn: "Pro rule: 'ob', 'bevor', and 'nachdem' also kick the conjugated verb to the very end.",
    },
    {
      id: "vo-l7-3",
      termDe: "ent- / ver- / be- → kein ‚ge-‘",
      meaningEn: "Inseparable prefixes skip 'ge-'",
      tipDe: "Perfekt-Trick: Verben mit ent-, ver-, be-, er- bilden Partizip II OHNE ‚ge-‘ (entschärft).",
      tipEn: "Perfekt trick: Verbs starting with ent-, ver-, be-, er- never add 'ge-' (entschärft).",
    },
  ],
};

const TASK_DE_META: Record<string, { hintDe: string; explanationDe: string }> = {
  "l1-t1": { hintDe: "‚Hund‘ ist maskulin (m.).", explanationDe: "‚Der Hund‘ ist maskulin Singular im Nominativ → Der." },
  "l1-t2": { hintDe: "‚Katze‘ ist feminin (f.).", explanationDe: "‚Die Katze‘ ist feminin Singular im Nominativ → Die." },
  "l1-t3": { hintDe: "‚Buch‘ ist neutral (n.) — bestimmter Artikel gesucht.", explanationDe: "‚Das Buch‘ ist neutral Singular → Das (bestimmter Artikel)." },
  "l1-t4": { hintDe: "‚Kinder‘ steht im Plural (Pl.).", explanationDe: "Im Nominativ Plural haben alle Nomen den Artikel ‚die‘ → Die Kinder." },
  "l1-t5": { hintDe: "Personen auf -er sind meistens maskulin.", explanationDe: "‚Der Lehrer‘ ist maskulin Singular → Der." },
  "l1-t6": { hintDe: "‚Sonne‘ endet auf -e und ist feminin (f.).", explanationDe: "‚Die Sonne‘ ist feminin Singular → Die." },
  "l1-t7": { hintDe: "‚Haus‘ ist neutral (n.).", explanationDe: "‚Das Haus‘ ist neutral Singular → Das." },
  "l1-t8": { hintDe: "Alle Nomen auf -chen sind neutral!", explanationDe: "Wegen der Endung ‚-chen‘ ist ‚Mädchen‘ immer neutral → Das Mädchen." },
  "l1-t9": { hintDe: "‚Bäume‘ ist Plural (der Baum → die Bäume).", explanationDe: "Alle Plural-Nomen stehen im Nominativ mit ‚die‘ → Die Bäume." },
  "l1-t10": { hintDe: "Artikel + Nomen + Verb + Ort.", explanationDe: "Das Handy (Subjekt) + liegt (Verb auf Pos. 2) + auf dem Tisch." },

  "l2-t1": { hintDe: "Infinitiv: kaufen (2. Person Singular ‚du‘).", explanationDe: "Bei ‚du‘ enden regelmäßige Verben auf -st → du kaufst." },
  "l2-t2": { hintDe: "Infinitiv: essen (Vokalwechsel e → i bei er/sie/es).", explanationDe: "‚essen‘ wechselt den Stammvokal von e auf i → Lukas isst." },
  "l2-t3": { hintDe: "Infinitiv: trinken (1. Person Plural ‚wir‘).", explanationDe: "Bei ‚wir‘ und ‚sie/Sie‘ behält das Verb die Endung -en → wir trinken." },
  "l2-t4": { hintDe: "Infinitiv: sprechen (2. Person Plural ‚ihr‘).", explanationDe: "Achtung: ‚ihr‘ hat KEINEN Vokalwechsel → ihr sprecht." },
  "l2-t5": { hintDe: "Infinitiv: spielen (1. Person Singular ‚ich‘).", explanationDe: "Bei ‚ich‘ enden regelmäßige Verben auf -e → ich spiele." },
  "l2-t6": { hintDe: "Infinitiv: fahren (Umlaut a → ä bei er/sie/es).", explanationDe: "‚fahren‘ bekommt in der 3. Person Singular einen Umlaut → Maya fährt." },
  "l2-t7": { hintDe: "Infinitiv: aufräumen (2. Person Singular, trennbar).", explanationDe: "Frage mit ‚du‘: Verb erhält -st, Vorsilbe ‚auf‘ steht am Ende → räumst ... auf." },
  "l2-t8": { hintDe: "Subjekt: meine Eltern (3. Person Plural).", explanationDe: "Plural-Subjekte (‚meine Eltern‘ = sie Pl.) nehmen die Endung -en → kochen." },
  "l2-t9": { hintDe: "Infinitiv: lesen (Vokalwechsel e → ie bei er/sie/es).", explanationDe: "‚lesen‘ wechselt e → ie in der 3. Person Singular → Tom liest." },
  "l2-t10": { hintDe: "Subjekt + Verb (Pos. 2) + Zeit + Objekt.", explanationDe: "‚Die Bäckerin‘ + ‚backt‘ (Verb auf Position 2) + ‚jeden Morgen Brot.‘" },

  "l3-t1": { hintDe: "der Roman → Akkusativ maskulin (unbestimmt).", explanationDe: "Maskuline Nomen wechseln im Akkusativ zu ‚den / einen / keinen‘ → einen Roman." },
  "l3-t2": { hintDe: "der Kugelschreiber → Akkusativ maskulin (bestimmt).", explanationDe: "Nach ‚suchen‘ steht das direkte Objekt im Akkusativ: der → den." },
  "l3-t3": { hintDe: "die Zeit → Akkusativ feminin.", explanationDe: "Feminine Nomen bleiben im Akkusativ ‚die / eine / keine‘ → keine Zeit." },
  "l3-t4": { hintDe: "Subjekt + Verb + Akkusativobjekt.", explanationDe: "Subjekt ‚Mein Bruder‘ + Verb auf Pos. 2 ‚kauft‘ + Akkusativ ‚einen neuen Rucksack.‘" },
  "l3-t5": { hintDe: "der Tisch + ‚brauchen‘ (verlangt immer Akkusativ).", explanationDe: "‚brauchen‘ verlangt ein Akkusativobjekt: der Tisch → einen großen Tisch." },
  "l3-t6": { hintDe: "das Wörterbuch (neutral im Akkusativ).", explanationDe: "Neutrale Nomen bleiben im Akkusativ ‚das‘ → das Wörterbuch." },
  "l3-t7": { hintDe: "der Bleistift → Akkusativ maskulin.", explanationDe: "Nach ‚haben‘ steht immer der Akkusativ: der Bleistift → einen Bleistift." },
  "l3-t8": { hintDe: "die Bibliothek → Akkusativ feminin.", explanationDe: "Feminine Artikel bleiben im Akkusativ ‚die‘ → die alte Bibliothek." },
  "l3-t9": { hintDe: "‚es gibt‘ verlangt immer den Akkusativ (der Roboter).", explanationDe: "Nach ‚es gibt‘ steht immer der Akkusativ → einen Roboter." },
  "l3-t10": { hintDe: "Verb auf Position 1 + Subjekt + Akkusativobjekt?", explanationDe: "Ja/Nein-Frage: Verb zuerst (‚Siehst‘) + ‚du‘ + Akkusativ (‚den grünen Ball?‘)." },

  "l4-t1": { hintDe: "der Bus + Präposition ‚mit‘ (immer Dativ).", explanationDe: "Nach ‚mit‘ steht immer der Dativ: der Bus → mit dem Bus." },
  "l4-t2": { hintDe: "meine Schwester + Verb ‚gehören‘ (Dativ).", explanationDe: "Im femininen Dativ wird aus ‚meine‘ → ‚meiner‘ (meiner kleinen Schwester)." },
  "l4-t3": { hintDe: "die Kinder (Plural) + Verb ‚helfen‘ (Dativ).", explanationDe: "Im Dativ Plural lautet der Artikel ‚den‘ und das Nomen erhält ein -n → den Kindern." },
  "l4-t4": { hintDe: "die Bibliothek + Präposition ‚zu‘ (Dativ).", explanationDe: "‚zu‘ verlangt immer den Dativ: die Bibliothek → zu der (zur) Bibliothek." },
  "l4-t5": { hintDe: "der Unterricht + Präposition ‚nach‘ (Dativ).", explanationDe: "‚nach‘ ist eine Dativ-Präposition: der Unterricht → nach dem Unterricht." },
  "l4-t6": { hintDe: "mein Freund + Verb ‚passen‘ (Dativ maskulin).", explanationDe: "Nach ‚passen‘ steht maskulin Dativ mit -em → meinem Freund." },
  "l4-t7": { hintDe: "das Jahr + Präposition ‚seit‘ (Dativ neutral).", explanationDe: "‚seit‘ verlangt den Dativ: das Jahr → seit einem Jahr." },
  "l4-t8": { hintDe: "die Großmutter + Verb ‚gefallen‘ (Dativ).", explanationDe: "‚gefallen‘ steht mit Dativ: die Großmutter → der Großmutter." },
  "l4-t9": { hintDe: "das Wetter + Präposition ‚bei‘ (Dativ).", explanationDe: "‚bei‘ verlangt immer den Dativ: das Wetter → bei diesem Wetter." },
  "l4-t10": { hintDe: "Subjekt + dankt + Dativobjekt + Art.", explanationDe: "‚danken‘ steht mit Dativ → Der Sportler dankt dem Trainer freundlich." },

  "l5-t1": { hintDe: "Hilfsverb für ‚spielen‘ (Aktivität ohne Ortswechsel).", explanationDe: "Bei ‚wir‘ und Aktivitäten wie ‚spielen‘ verwendet man ‚haben‘ → wir haben gespielt." },
  "l5-t2": { hintDe: "‚gehen‘ drückt eine Bewegung aus → Hilfsverb ‚sein‘.", explanationDe: "Verben der Bewegung stehen im Perfekt mit ‚sein‘ → Sofia ist gegangen." },
  "l5-t3": { hintDe: "Partizip II von ‚schreiben‘ (unregelmäßig).", explanationDe: "‚schreiben‘ ist unregelmäßig → Partizip II lautet ‚geschrieben‘." },
  "l5-t4": { hintDe: "Partizip II von ‚kochen‘ (regelmäßig).", explanationDe: "Regelmäßige Verben bilden Partizip II mit ge- + Stamm + -t → gekocht." },
  "l5-t5": { hintDe: "Ortswechsel mit ‚fahren‘ → Hilfsverb ‚sein‘ (3. Pers. Sg.).", explanationDe: "‚unsere Klasse‘ ist Singular und ‚fahren‘ zeigt Bewegung → ist gefahren." },
  "l5-t6": { hintDe: "Partizip II von ‚vergessen‘ (untrennbare Vorsilbe ver-).", explanationDe: "Verben mit ver-/be-/er- bekommen KEIN ge- → vergessen." },
  "l5-t7": { hintDe: "‚einschlafen‘ zeigt einen Zustandswechsel → ‚sein‘ (ihr).", explanationDe: "Bei Zustandswechsel steht ‚sein‘: ihr seid eingeschlafen." },
  "l5-t8": { hintDe: "Partizip II von ‚fotografieren‘ (-ieren).", explanationDe: "Verben auf -ieren erhalten KEIN ge- → fotografiert." },
  "l5-t9": { hintDe: "‚springen‘ ist eine Bewegung → Hilfsverb ‚sein‘.", explanationDe: "‚springen‘ drückt Ortswechsel aus → ist gesprungen." },
  "l5-t10": { hintDe: "Subjekt + Hilfsverb (Pos. 2) + ... + Partizip II (Ende).", explanationDe: "Im Perfekt steht das Hilfsverb auf Pos. 2 (‚haben‘) und das Partizip II ganz am Ende (‚gesungen.‘)." },

  "l6-t1": { hintDe: "Grund angeben → kausale Konjunktion mit Verb am Ende.", explanationDe: "‚weil‘ nennt einen Grund und schickt das konjugierte Verb ans Ende → weil ich ... möchte." },
  "l6-t2": { hintDe: "Im ‚dass‘-Satz steht das konjugierte Verb ganz am Ende.", explanationDe: "Für ‚wir‘ braucht man -en → dass wir heute das Finale schaffen." },
  "l6-t3": { hintDe: "Bedingung / Zeit → ‚wenn‘ (nicht Grund!).", explanationDe: "‚Wenn‘ leitet einen Bedingungs- oder Zeitsatz ein (nicht einen Grund wie ‚weil‘)." },
  "l6-t4": { hintDe: "Indirekte Aussage nach ‚wissen‘.", explanationDe: "‚dass‘ leitet eine Aussage ein → Leo weiß, dass ..." },
  "l6-t5": { hintDe: "Grund mit Verb am Satzende (‚regnet‘ steht hinten!).", explanationDe: "Weil ‚regnet‘ am Ende steht, braucht man ‚weil‘ (nicht ‚denn‘)." },
  "l6-t6": { hintDe: "Bedingung mit Verb am Ende des Nebensatzes.", explanationDe: "‚Wenn du willst‘ bedeutet ‚Falls du willst‘ — ‚willst‘ rückt ans Ende!" },
  "l6-t7": { hintDe: "Verbform für ‚Mia‘ (3. Pers. Sg.) am Satzende.", explanationDe: "3. Person Singular ‚Mia‘ endet auf -t am Satzende → gewinnt." },
  "l6-t8": { hintDe: "Gegensatz + Verb am Ende (‚scheinen‘).", explanationDe: "‚die Sonne‘ ist 3. Person Singular → obwohl die Sonne heute scheint." },
  "l6-t9": { hintDe: "weil + Subjekt + ... + Verb am Ende.", explanationDe: "Nach ‚weil‘ wandert das konjugierte Verb (‚habe.‘) ganz ans Ende!" },
  "l6-t10": { hintDe: "dass + Subjekt + Objekt/Adjektiv + konjugiertes Verb.", explanationDe: "Nach ‚dass‘ rückt das konjugierte Verb (‚spielt.‘) an das Ende des Nebensatzes." },

  "l7-t1": { hintDe: "Präposition ‚trotz‘ steht mit Genitiv (der Wind → des Windes).", explanationDe: "Nach ‚trotz‘ steht im Standarddeutschen der Genitiv: der Wind → trotz des starken Windes." },
  "l7-t2": { hintDe: "‚legen‘ fragt ‚Wohin?‘ → Wechselpräposition ‚auf‘ mit Akkusativ.", explanationDe: "Bei Richtung (Wohin legen?) steht nach ‚auf‘ der Akkusativ maskulin → auf den schmalen Stein." },
  "l7-t3": { hintDe: "‚liegen‘ fragt ‚Wo?‘ → Wechselpräposition ‚auf‘ mit Dativ.", explanationDe: "Bei einem festen Ort (Wo liegt die Krone?) verlangt ‚auf‘ den Dativ → auf dem höchsten Turm." },
  "l7-t4": { hintDe: "‚starten‘ im Perfekt (Plural ‚alle‘) am Ende des Nebensatzes.", explanationDe: "Bei ‚alle‘ (Plural) und ‚starten‘ steht ‚sind‘ am Ende des nachdem-Satzes." },
  "l7-t5": { hintDe: "‚helfen‘ verlangt immer den Dativ (Plural: die Läuferinnen).", explanationDe: "Im Dativ Plural heißt der Artikel ‚den‘ → hilft den schnellen Läuferinnen." },
  "l7-t6": { hintDe: "Partizip II von ‚entschärfen‘ (untrennbares Präfix ent-).", explanationDe: "Verben mit der untrennbaren Vorsilbe ent- bekommen KEIN ge- → entschärft." },
  "l7-t7": { hintDe: "Indirekte Ja/Nein-Frage nach ‚Ich frage mich, ...‘.", explanationDe: "‚ob‘ leitet eine indirekte Ja/Nein-Frage ein und schiebt das Verb ans Ende." },
  "l7-t8": { hintDe: "Zeitlicher Nebensatz (‚bevor‘) mit Verb am Ende.", explanationDe: "‚Bevor‘ ist eine unterordnende Konjunktion → das Verb ‚springst‘ steht am Satzende." },
  "l7-t9": { hintDe: "obwohl + Subjekt + ... + Verb am Ende.", explanationDe: "Nach ‚obwohl‘ wandert das konjugierte Verb (‚ist.‘) ganz ans Ende!" },
  "l7-t10": { hintDe: "Subjekt + Hilfsverb (Pos. 2) + Akkusativobjekt + Partizip II (Ende).", explanationDe: "Satzklammer im Perfekt: ‚Wir haben den schweren Gauntlet gemeistert.‘" },

  // World-level deduplicated quiz variants — ice_cave-1 (Präsens)
  "ic1-t1": { hintDe: "Infinitiv: frieren (1. Person Plural ‚wir‘).", explanationDe: "Bei ‚wir‘ behält das Verb die Endung -en → wir frieren." },
  "ic1-t2": { hintDe: "Infinitiv: rutschen (2. Person Singular ‚du‘).", explanationDe: "Bei ‚du‘ nach -sch/-s/-z: hier ‚rutschst‘ (Endung -st)." },
  "ic1-t3": { hintDe: "Infinitiv: fallen (Vokalwechsel a → ä bei er/sie/es).", explanationDe: "‚fallen‘ bekommt in der 3. Person Singular einen Umlaut → Der Schnee fällt." },
  "ic1-t4": { hintDe: "Infinitiv: tragen (Umlaut a → ä bei er/sie/es).", explanationDe: "‚tragen‘ bildet in der 3. Person Singular ‚trägt‘ → Mia trägt." },
  "ic1-t5": { hintDe: "Infinitiv: sehen (Vokalwechsel e → ie bei er/sie/es).", explanationDe: "‚sehen‘ wechselt e → ie → Der Pinguin sieht." },
  "ic1-t6": { hintDe: "Infinitiv: bauen (2. Person Plural ‚ihr‘).", explanationDe: "Bei ‚ihr‘ endet das Verb auf -t → ihr baut." },
  "ic1-t7": { hintDe: "Infinitiv: halten (Vokalwechsel a → ä, Stamm auf -t).", explanationDe: "Bei ‚halten‘ in 3. Person Singular: ‚hält‘." },
  "ic1-t8": { hintDe: "Infinitiv: anziehen (trennbares Verb, ‚ich‘).", explanationDe: "Trennbares Verb: ‚ziehe‘ auf Pos. 2, Präfix ‚an‘ am Satzende." },
  "ic1-t9": { hintDe: "Subjekt: die Kinder (3. Person Plural).", explanationDe: "Plural-Subjekt ‚die Kinder‘ nimmt die Endung -en → laufen." },
  "ic1-t10": { hintDe: "Subjekt + Verb (Pos. 2) + Ort.", explanationDe: "Aussagesatz im Präsens: ‚Der Eisbär läuft über das Eis.‘" },

  // World-level deduplicated quiz variants — lava_volcano-1 (Dativ & Präpositionen)
  "lv1-t1": { hintDe: "der Vulkan + Präposition ‚aus‘ (immer Dativ).", explanationDe: "‚aus‘ verlangt immer den Dativ: der Vulkan → aus dem Vulkan." },
  "lv1-t2": { hintDe: "die Brücke + Präposition ‚von‘ (immer Dativ).", explanationDe: "‚von‘ verlangt immer den Dativ: die Brücke → von der Brücke." },
  "lv1-t3": { hintDe: "mein Team + Verb ‚helfen‘ (immer Dativ).", explanationDe: "‚helfen‘ steht mit Dativ neutrum: das Team → meinem Team." },
  "lv1-t4": { hintDe: "der Helm + Präposition ‚mit‘ (immer Dativ).", explanationDe: "‚mit‘ verlangt den Dativ: der Helm → mit dem Helm." },
  "lv1-t5": { hintDe: "die Steine (Plural) + Präposition ‚zwischen‘ (Wo? → Dativ).", explanationDe: "Im Dativ Plural: ‚den‘ + -n → zwischen den Steinen." },
  "lv1-t6": { hintDe: "der Krater + Präposition ‚zu‘ (immer Dativ).", explanationDe: "‚zu‘ verlangt immer den Dativ: der Krater → zu dem (zum) Krater." },
  "lv1-t7": { hintDe: "das Feuer + Präposition ‚bei‘ (immer Dativ).", explanationDe: "‚bei‘ steht mit Dativ neutrum: das Feuer → bei dem (beim) Feuer." },
  "lv1-t8": { hintDe: "die Forscherin + Verb ‚danken‘ (immer Dativ).", explanationDe: "‚danken‘ verlangt den Dativ feminin: die Forscherin → der Forscherin." },
  "lv1-t9": { hintDe: "der Lavastrom + Präposition ‚nach‘ (immer Dativ).", explanationDe: "‚nach‘ verlangt den Dativ maskulin: der Lavastrom → nach dem Lavastrom." },
  "lv1-t10": { hintDe: "Subjekt + hilft + Dativobjekt + Ort.", explanationDe: "‚helfen‘ verlangt Dativ: ‚Mira hilft dem Freund im Krater.‘" },

  // World-level deduplicated quiz variants — ruins-1 (Perfekt)
  "ru1-t1": { hintDe: "‚klettern‘ ist eine Bewegung → Hilfsverb ‚sein‘ (wir).", explanationDe: "Bewegungsverben bilden Perfekt mit ‚sein‘ → wir sind geklettert." },
  "ru1-t2": { hintDe: "Partizip II von ‚finden‘ (unregelmäßig).", explanationDe: "‚finden‘ ist unregelmäßig → Partizip II lautet ‚gefunden‘." },
  "ru1-t3": { hintDe: "Partizip II von ‚entdecken‘ (untrennbare Vorsilbe ent-).", explanationDe: "Verben mit ent- bekommen KEIN ge- → entdeckt." },
  "ru1-t4": { hintDe: "‚laufen‘ ist eine Bewegung → Hilfsverb ‚sein‘ (3. Pers. Sg.).", explanationDe: "‚laufen‘ drückt Bewegung aus → Der Forscher ist gelaufen." },
  "ru1-t5": { hintDe: "Partizip II von ‚öffnen‘ (regelmäßig auf -n).", explanationDe: "Regelmäßiges Verb mit Stamm auf -n: ‚geöffnet‘." },
  "ru1-t6": { hintDe: "‚bleiben‘ bildet Perfekt IMMER mit ‚sein‘!", explanationDe: "Ausnahme ‚bleiben‘ nimmt ‚sein‘ → ihr seid geblieben." },
  "ru1-t7": { hintDe: "Partizip II von ‚studieren‘ (-ieren, kein ge-!).", explanationDe: "Verben auf -ieren bekommen KEIN ge- → studiert." },
  "ru1-t8": { hintDe: "‚sehen‘ (Aktivität mit Objekt) → Hilfsverb ‚haben‘.", explanationDe: "‚sehen‘ bildet das Perfekt mit ‚haben‘ → Anna hat gesehen." },
  "ru1-t9": { hintDe: "Partizip II von ‚verschwinden‘ (Vorsilbe ver-, unregelmäßig).", explanationDe: "Untrennbares Präfix ver- (kein ge-) → verschwunden." },
  "ru1-t10": { hintDe: "Subjekt + Hilfsverb (Pos. 2) + Objekt + Partizip II (Ende).", explanationDe: "Satzklammer im Perfekt: ‚Wir haben die alte Ruine entdeckt.‘" },

  // World-level deduplicated quiz variants — ruins-2 (Nebensätze)
  "ru2-t1": { hintDe: "Gegensatz ('although') → Verb am Ende.", explanationDe: "‚obwohl‘ drückt einen Gegensatz aus und schickt das Verb ans Ende." },
  "ru2-t2": { hintDe: "Indirekte Aussage nach ‚glauben‘.", explanationDe: "‚dass‘ leitet eine Aussage ein → Leon glaubt, dass ..." },
  "ru2-t3": { hintDe: "Grund mit Verb am Ende (‚scheint‘ steht hinten!).", explanationDe: "Weil ‚scheint‘ am Satzende steht, brauchen wir ‚weil‘ (nicht ‚denn‘)." },
  "ru2-t4": { hintDe: "Im ‚wenn‘-Satz steht das konjugierte Verb am Ende.", explanationDe: "Für ‚du‘ endet das Verb auf -st → wenn du die Tür öffnest." },
  "ru2-t5": { hintDe: "Bedingung ('if/when') mit Verb am Ende.", explanationDe: "‚Wenn‘ leitet eine Bedingung ein → Wenn der Sandsturm kommt." },
  "ru2-t6": { hintDe: "Verbform für ‚die Forscher‘ (Plural) am Ende des Nebensatzes.", explanationDe: "Plural-Subjekt ‚die Forscher‘ nimmt -en → dass die Forscher finden." },
  "ru2-t7": { hintDe: "Indirekte Aussage mit ‚dass‘ + Verb am Ende (3. Pers. Sg.).", explanationDe: "3. Person Singular ‚die Statue‘ endet auf -t → bewacht." },
  "ru2-t8": { hintDe: "Grund mit Verb am Ende (nicht ‚denn‘!).", explanationDe: "‚weil‘ schickt das konjugierte Verb (‚ist‘) ganz ans Ende." },
  "ru2-t9": { hintDe: "weil + Subjekt + ... + Verb am Ende.", explanationDe: "Nach ‚weil‘ steht das konjugierte Verb (‚leuchtet.‘) am Ende." },
  "ru2-t10": { hintDe: "obwohl + Subjekt + ... + Verb am Ende.", explanationDe: "Nach ‚obwohl‘ wandert das konjugierte Verb (‚ist.‘) ganz ans Ende." },

  // World-level deduplicated quiz variants — ruins-3 (Hardcore Mix)
  "ru3-t1": { hintDe: "Präposition ‚während‘ verlangt Genitiv (der Sandsturm → des).", explanationDe: "Nach ‚während‘ steht Genitiv maskulin → während des Sandsturms." },
  "ru3-t2": { hintDe: "Wechselpräposition ‚in‘ + Richtung (Wohin?) → Akkusativ maskulin.", explanationDe: "‚treten‘ zeigt eine Richtung (Wohin?) → in den dunklen Tempel." },
  "ru3-t3": { hintDe: "Wechselpräposition ‚vor‘ + Ort (Wo?) → Dativ maskulin.", explanationDe: "‚stehen‘ zeigt einen festen Ort (Wo?) → vor dem goldenen Altar." },
  "ru3-t4": { hintDe: "‚begegnen‘ verlangt IMMER den Dativ (der Wächter).", explanationDe: "Nach ‚begegnen‘ steht der Dativ maskulin → dem alten Wächter." },
  "ru3-t5": { hintDe: "Partizip II von ‚zerstören‘ (untrennbare Vorsilbe zer-).", explanationDe: "Verben mit zer- bilden Partizip II OHNE ge- → zerstört." },
  "ru3-t6": { hintDe: "‚entkommen‘ (Bewegung/Zustandswechsel) → Hilfsverb ‚sein‘.", explanationDe: "‚entkommen‘ bildet das Perfekt mit ‚sein‘ → wir sind entkommen." },
  "ru3-t7": { hintDe: "Zeitlicher Nebensatz ('until') mit Verb am Ende.", explanationDe: "‚bis‘ ist unterordnend und schickt das Verb (‚aufgeht‘) ans Ende." },
  "ru3-t8": { hintDe: "Indirekte Ja/Nein-Frage nach ‚Niemand weiß, ...‘.", explanationDe: "‚ob‘ leitet eine indirekte Ja/Nein-Frage mit Verb am Ende ein." },
  "ru3-t9": { hintDe: "nachdem + Subjekt + ... + Hilfsverb am Ende.", explanationDe: "Nach ‚nachdem‘ wandert das konjugierte Hilfsverb (‚hat.‘) ans Ende." },
  "ru3-t10": { hintDe: "Subjekt + Hilfsverb (Pos. 2) + Objekt + Partizip II (Ende).", explanationDe: "Satzklammer im Perfekt: ‚Wir haben den großen Tempel gerettet.‘" },
};

export const TOTAL_GRAMMAR_LEVELS = GERMAN_GRAMMAR_STATIONS.length;

export const WORLD_QUIZ_VARIANTS: Record<string, GrammarTask[]> = {
  "ice_cave-1": [
    {
      id: "ic1-t1",
      kind: "choice",
      promptDe: "Wir ___ in der dunklen Eishöhle sehr schnell.",
      promptHint: "Infinitiv: frieren (1st person plural 'wir')",
      options: ["friere", "frierst", "friert", "frieren"],
      correctAnswer: "frieren",
      explanation: "With 'wir', verbs keep the -en ending -> wir frieren.",
    },
    {
      id: "ic1-t2",
      kind: "choice",
      promptDe: "Du ___ vorsichtig über die glatte Eisplatte.",
      promptHint: "Infinitiv: rutschen (2nd person singular 'du')",
      options: ["rutsche", "rutschst", "rutscht", "rutschen"],
      correctAnswer: "rutschst",
      explanation: "With 'du', regular verbs take the ending -st -> du rutschst.",
    },
    {
      id: "ic1-t3",
      kind: "choice",
      promptDe: "Der kalte Schnee ___ leise auf die Gletscherbrücke.",
      promptHint: "Infinitiv: fallen (vowel shift a -> ä for 3rd person sg.)",
      options: ["fallt", "falle", "fällt", "fällst"],
      correctAnswer: "fällt",
      explanation: "'fallen' takes an umlaut (a -> ä) in 3rd person singular -> fällt.",
    },
    {
      id: "ic1-t4",
      kind: "choice",
      promptDe: "Mia ___ heute eine dicke Wintermütze.",
      promptHint: "Infinitiv: tragen (umlaut a -> ä for er/sie/es)",
      options: ["tragt", "trägt", "trage", "tragen"],
      correctAnswer: "trägt",
      explanation: "'tragen' changes a -> ä for er/sie/es -> Mia trägt.",
    },
    {
      id: "ic1-t5",
      kind: "choice",
      promptDe: "Der kleine Pinguin ___ einen glitzernden Fisch.",
      promptHint: "Infinitiv: sehen (vowel shift e -> ie)",
      options: ["seht", "sehe", "sieht", "sehen"],
      correctAnswer: "sieht",
      explanation: "'sehen' shifts e -> ie in 3rd person singular -> sieht.",
    },
    {
      id: "ic1-t6",
      kind: "choice",
      promptDe: "Ihr ___ zusammen eine riesige Schneefestung.",
      promptHint: "Infinitiv: bauen (2nd person plural 'ihr')",
      options: ["baue", "baust", "baut", "bauen"],
      correctAnswer: "baut",
      explanation: "With 'ihr', regular verbs take the ending -t -> ihr baut.",
    },
    {
      id: "ic1-t7",
      kind: "choice",
      promptDe: "Das starke Seil ___ die ganze Eisbrücke fest.",
      promptHint: "Infinitiv: halten (3rd person sg., a -> ä)",
      options: ["haltet", "hält", "halte", "hälst"],
      correctAnswer: "hält",
      explanation: "'halten' becomes 'hält' in 3rd person singular.",
    },
    {
      id: "ic1-t8",
      kind: "choice",
      promptDe: "Ich ___ mir sofort warme Handschuhe an.",
      promptHint: "Infinitiv: anziehen (separable verb, 1st person sg.)",
      options: ["ziehe", "ziehst", "zieht", "ziehen"],
      correctAnswer: "ziehe",
      explanation: "With 'ich', the verb takes -e and the prefix 'an' goes to the end -> ziehe ... an.",
    },
    {
      id: "ic1-t9",
      kind: "choice",
      promptDe: "Die Kinder ___ mutig bis zum Gletschertor.",
      promptHint: "Subject: die Kinder (3rd person plural)",
      options: ["läuft", "laufe", "läufst", "laufen"],
      correctAnswer: "laufen",
      explanation: "Plural subjects take the -en ending -> die Kinder laufen.",
    },
    {
      id: "ic1-t10",
      kind: "word_order",
      promptDe: "Ordne den Aussagesatz im Präsens:",
      promptHint: "Subject + verb (pos. 2) + prepositional phrase.",
      tiles: ["Eis.", "Der", "läuft", "über", "Eisbär", "das"],
      correctOrder: ["Der", "Eisbär", "läuft", "über", "das", "Eis."],
      explanation: "Main clause word order: 'Der Eisbär' + 'läuft' (pos. 2) + 'über das Eis.'",
    },
  ],
  "lava_volcano-1": [
    {
      id: "lv1-t1",
      kind: "choice",
      promptDe: "Heißer Rauch steigt aus ___ großen Vulkan.",
      promptHint: "der Vulkan + preposition 'aus' (always dative)",
      options: ["der", "den", "dem", "das"],
      correctAnswer: "dem",
      explanation: "'aus' always requires the dative case: der Vulkan -> aus dem Vulkan.",
    },
    {
      id: "lv1-t2",
      kind: "choice",
      promptDe: "Die Läufer springen schnell von ___ schmalen Brücke.",
      promptHint: "die Brücke + preposition 'von' (always dative)",
      options: ["der", "die", "dem", "den"],
      correctAnswer: "der",
      explanation: "'von' always takes the dative case: die Brücke -> von der Brücke.",
    },
    {
      id: "lv1-t3",
      kind: "choice",
      promptDe: "Jonas hilft ___ mutigen Team durch die Hitze.",
      promptHint: "das Team + verb 'helfen' (always dative)",
      options: ["mein", "meinen", "meinem", "meiner"],
      correctAnswer: "meinem",
      explanation: "'helfen' requires dative; neuter dative uses -em -> meinem mutigen Team.",
    },
    {
      id: "lv1-t4",
      kind: "choice",
      promptDe: "Mit ___ roten Helm bist du gut geschützt.",
      promptHint: "der Helm + preposition 'mit' (always dative)",
      options: ["der", "dem", "den", "des"],
      correctAnswer: "dem",
      explanation: "'mit' always takes dative: der Helm -> mit dem roten Helm.",
    },
    {
      id: "lv1-t5",
      kind: "choice",
      promptDe: "Die Lava fließt gefährlich zwischen ___ Steinen.",
      promptHint: "die Steine (plural) + location (Wo? -> dative)",
      options: ["die", "der", "dem", "den"],
      correctAnswer: "den",
      explanation: "Static location (Wo?) with 'zwischen' uses dative plural -> den Steinen.",
    },
    {
      id: "lv1-t6",
      kind: "choice",
      promptDe: "Wir klettern mutig zu ___ obersten Krater.",
      promptHint: "der Krater + preposition 'zu' (always dative)",
      options: ["der", "den", "dem", "das"],
      correctAnswer: "dem",
      explanation: "'zu' always takes the dative case: der Krater -> zu dem (zum) Krater.",
    },
    {
      id: "lv1-t7",
      kind: "choice",
      promptDe: "Bei ___ heißen Feuer brauchen wir viel Ausdauer.",
      promptHint: "das Feuer + preposition 'bei' (always dative)",
      options: ["dieses", "diesen", "dieser", "diesem"],
      correctAnswer: "diesem",
      explanation: "'bei' always takes dative: das Feuer -> bei diesem heißen Feuer.",
    },
    {
      id: "lv1-t8",
      kind: "choice",
      promptDe: "Alle Spieler danken ___ klugen Forscherin.",
      promptHint: "die Forscherin + verb 'danken' (dative)",
      options: ["der", "die", "dem", "den"],
      correctAnswer: "der",
      explanation: "'danken' requires a dative object: die Forscherin -> der klugen Forscherin.",
    },
    {
      id: "lv1-t9",
      kind: "choice",
      promptDe: "Nach ___ wilden Lavastrom erreichen wir das Ziel.",
      promptHint: "der Lavastrom + preposition 'nach' (always dative)",
      options: ["der", "den", "dem", "des"],
      correctAnswer: "dem",
      explanation: "'nach' is a dative preposition: der Lavastrom -> nach dem Lavastrom.",
    },
    {
      id: "lv1-t10",
      kind: "word_order",
      promptDe: "Bilde den Dativsatz im Vulkan:",
      promptHint: "Subject + hilft + dative object + location.",
      tiles: ["Krater.", "dem", "Mira", "im", "Freund", "hilft"],
      correctOrder: ["Mira", "hilft", "dem", "Freund", "im", "Krater."],
      explanation: "'helfen' takes a dative object -> 'Mira hilft dem Freund im Krater.'",
    },
  ],
  "ruins-1": [
    {
      id: "ru1-t1",
      kind: "choice",
      promptDe: "Gestern ___ wir über die alte Tempelmauer geklettert.",
      promptHint: "Auxiliary verb for 'klettern' (movement)",
      options: ["haben", "sind", "seid", "hat"],
      correctAnswer: "sind",
      explanation: "Movement verbs like 'klettern' take 'sein' in Perfekt -> wir sind geklettert.",
    },
    {
      id: "ru1-t2",
      kind: "choice",
      promptDe: "Lina hat in der Ruine eine goldene Karte ___.",
      promptHint: "Partizip II of 'finden' (irregular)",
      options: ["gefindet", "finden", "gefunden", "fand"],
      correctAnswer: "gefunden",
      explanation: "'finden' is irregular -> Partizip II is 'gefunden'.",
    },
    {
      id: "ru1-t3",
      kind: "choice",
      promptDe: "Wir haben endlich den geheimen Ausgang ___.",
      promptHint: "Partizip II of 'entdecken' (inseparable prefix ent-)",
      options: ["geentdeckt", "entdeckt", "entdecken", "entdeckte"],
      correctAnswer: "entdeckt",
      explanation: "Verbs with inseparable prefix 'ent-' never take 'ge-' -> entdeckt.",
    },
    {
      id: "ru1-t4",
      kind: "choice",
      promptDe: "Der Forscher ___ schnell durch den langen Korridor gelaufen.",
      promptHint: "'laufen' expresses movement -> auxiliary 'sein'",
      options: ["hat", "ist", "sind", "haben"],
      correctAnswer: "ist",
      explanation: "Movement verb 'laufen' takes 'sein' -> ist gelaufen.",
    },
    {
      id: "ru1-t5",
      kind: "choice",
      promptDe: "Das schwere Steintor hat sich plötzlich ___.",
      promptHint: "Partizip II of 'öffnen' (regular)",
      options: ["geöffnen", "geöffnet", "öffnet", "öffnen"],
      correctAnswer: "geöffnet",
      explanation: "Regular verb 'öffnen' forms Partizip II as 'geöffnet'.",
    },
    {
      id: "ru1-t6",
      kind: "choice",
      promptDe: "Wie lange ___ ihr gestern im alten Tempel geblieben?",
      promptHint: "'bleiben' always takes 'sein' in Perfekt!",
      options: ["habt", "seid", "sind", "hat"],
      correctAnswer: "seid",
      explanation: "'bleiben' is a classic 'sein' verb -> ihr seid geblieben.",
    },
    {
      id: "ru1-t7",
      kind: "choice",
      promptDe: "Er hat die alten Symbole an der Säule genau ___.",
      promptHint: "Partizip II of 'studieren' (-ieren, no ge-)",
      options: ["gestudiert", "studiert", "studieren", "studierte"],
      correctAnswer: "studiert",
      explanation: "Verbs ending in -ieren never take 'ge-' -> studiert.",
    },
    {
      id: "ru1-t8",
      kind: "choice",
      promptDe: "Anna ___ einen seltsamen Schatten im Hof gesehen.",
      promptHint: "'sehen' takes auxiliary 'haben'",
      options: ["ist", "hat", "sind", "hatte"],
      correctAnswer: "hat",
      explanation: "With a direct object, 'sehen' uses 'haben' -> Anna hat gesehen.",
    },
    {
      id: "ru1-t9",
      kind: "choice",
      promptDe: "Der goldene Schlüssel ist spurlos im Sand ___.",
      promptHint: "Partizip II of 'verschwinden' (prefix ver-)",
      options: ["geverschwunden", "verschwunden", "verschwindet", "verschwand"],
      correctAnswer: "verschwunden",
      explanation: "Inseparable prefix 'ver-' takes no 'ge-' -> verschwunden.",
    },
    {
      id: "ru1-t10",
      kind: "word_order",
      promptDe: "Ordne den Perfektsatz in der Ruine:",
      promptHint: "Subject + haben (pos. 2) + object + Partizip II (end).",
      tiles: ["entdeckt.", "alte", "Wir", "Ruine", "die", "haben"],
      correctOrder: ["Wir", "haben", "die", "alte", "Ruine", "entdeckt."],
      explanation: "In Perfekt, the auxiliary sits in position 2 ('haben') and Partizip II ends the clause ('entdeckt.').",
    },
  ],
  "ruins-2": [
    {
      id: "ru2-t1",
      kind: "choice",
      promptDe: "Wir gehen weiter, ___ der alte Tempel sehr dunkel ist.",
      promptHint: "Contrast ('although') with verb at the end",
      options: ["obwohl", "und", "oder", "denn"],
      correctAnswer: "obwohl",
      explanation: "'obwohl' expresses contrast and pushes the conjugated verb ('ist') to the end.",
    },
    {
      id: "ru2-t2",
      kind: "choice",
      promptDe: "Leon glaubt, ___ sich hinter der Mauer ein Schatz versteckt.",
      promptHint: "Indirect statement after 'glauben'",
      options: ["wenn", "dass", "weil", "obwohl"],
      correctAnswer: "dass",
      explanation: "'dass' (that) introduces a statement clause -> Leon glaubt, dass ...",
    },
    {
      id: "ru2-t3",
      kind: "choice",
      promptDe: "Die Ruine glänzt golden, ___ die Abendsonne hell scheint.",
      promptHint: "Reason with verb at the end ('scheint' is last!)",
      options: ["denn", "weil", "aber", "sondern"],
      correctAnswer: "weil",
      explanation: "Because 'scheint' sits at the end of the clause, use 'weil' (not 'denn').",
    },
    {
      id: "ru2-t4",
      kind: "choice",
      promptDe: "Pass gut auf, wenn du die schwere Steintür ___!",
      promptHint: "Verb form for 'du' at the end of the wenn-clause",
      options: ["öffnest", "öffnet", "öffne", "öffnen"],
      correctAnswer: "öffnest",
      explanation: "With 'du', the conjugated verb takes -st at the end -> öffnest.",
    },
    {
      id: "ru2-t5",
      kind: "choice",
      promptDe: "___ der Sandsturm beginnt, suchen alle schnell Schutz.",
      promptHint: "Condition / time ('when / if') with verb at the end",
      options: ["Dass", "Wenn", "Weil", "Denn"],
      correctAnswer: "Wenn",
      explanation: "'Wenn' introduces a time or condition clause with the verb at the end.",
    },
    {
      id: "ru2-t6",
      kind: "choice",
      promptDe: "Ich hoffe, dass die Forscher das alte Rätsel schnell ___.",
      promptHint: "Plural verb form for 'die Forscher' at the end",
      options: ["löst", "lösen", "löse", "löstest"],
      correctAnswer: "lösen",
      explanation: "Plural subject 'die Forscher' takes -en at the end -> lösen.",
    },
    {
      id: "ru2-t7",
      kind: "choice",
      promptDe: "Die Inschrift sagt, dass die Statue das Tor ___.",
      promptHint: "3rd person sg. verb form for 'die Statue' at the end",
      options: ["bewachen", "bewachst", "bewacht", "bewache"],
      correctAnswer: "bewacht",
      explanation: "'die Statue' is 3rd person singular -> bewacht.",
    },
    {
      id: "ru2-t8",
      kind: "choice",
      promptDe: "Wir rennen über die Brücke, ___ die Zeit fast abgelaufen ist.",
      promptHint: "Reason with verb at the end (not 'denn')",
      options: ["weil", "denn", "oder", "aber"],
      correctAnswer: "weil",
      explanation: "'weil' pushes the conjugated verb ('ist') to the end of the clause.",
    },
    {
      id: "ru2-t9",
      kind: "word_order",
      promptDe: "Ordne den Nebensatz mit 'weil' (Verb ans Ende!):",
      promptHint: "weil + subject + adverb + verb at the end.",
      tiles: ["leuchtet.", "weil", "der", "Kristall", "hell"],
      correctOrder: ["weil", "der", "Kristall", "hell", "leuchtet."],
      explanation: "After 'weil', the conjugated verb ('leuchtet.') goes to the very end.",
    },
    {
      id: "ru2-t10",
      kind: "word_order",
      promptDe: "Ordne den Nebensatz mit 'obwohl':",
      promptHint: "obwohl + subject + adjective + verb at the end.",
      tiles: ["ist.", "sehr", "obwohl", "Brücke", "alt", "die"],
      correctOrder: ["obwohl", "die", "Brücke", "sehr", "alt", "ist."],
      explanation: "After 'obwohl', the conjugated verb ('ist.') jumps to the very end.",
    },
  ],
  "ruins-3": [
    {
      id: "ru3-t1",
      kind: "choice",
      promptDe: "Während ___ starken Sandsturms bleiben wir hinter der Säule.",
      promptHint: "Preposition 'während' takes genitive (der Sandsturm -> des)",
      options: ["des", "dem", "den", "der"],
      correctAnswer: "des",
      explanation: "'während' takes the genitive case: der Sandsturm -> während des Sandsturms.",
    },
    {
      id: "ru3-t2",
      kind: "choice",
      promptDe: "Die Gruppe tritt mutig in ___ dunklen Tempel.",
      promptHint: "Two-way preposition 'in' + direction (Wohin?) -> accusative",
      options: ["der", "dem", "den", "des"],
      correctAnswer: "den",
      explanation: "'treten' indicates movement/direction (Wohin?) -> accusative masculine: in den Tempel.",
    },
    {
      id: "ru3-t3",
      kind: "choice",
      promptDe: "Der Wächter steht unbeweglich vor ___ goldenen Altar.",
      promptHint: "Two-way preposition 'vor' + location (Wo?) -> dative",
      options: ["den", "dem", "der", "des"],
      correctAnswer: "dem",
      explanation: "'stehen' indicates a static location (Wo?) -> dative masculine: vor dem Altar.",
    },
    {
      id: "ru3-t4",
      kind: "choice",
      promptDe: "Im letzten Raum begegnen wir ___ alten Wächter.",
      promptHint: "Verb 'begegnen' always takes dative (der Wächter)",
      options: ["den", "dem", "der", "des"],
      correctAnswer: "dem",
      explanation: "'begegnen' requires the dative case: der Wächter -> dem alten Wächter.",
    },
    {
      id: "ru3-t5",
      kind: "choice",
      promptDe: "Der Pfeil hat die steinerne Statue zum Glück nicht ___.",
      promptHint: "Partizip II of 'zerstören' (inseparable prefix zer-)",
      options: ["gezerstört", "zerstört", "zerstören", "zerstorte"],
      correctAnswer: "zerstört",
      explanation: "Verbs with inseparable prefix 'zer-' never take 'ge-' -> zerstört.",
    },
    {
      id: "ru3-t6",
      kind: "choice",
      promptDe: "Zum Glück ___ wir der großen Falle rechtzeitig entkommen.",
      promptHint: "'entkommen' takes auxiliary 'sein' in Perfekt",
      options: ["haben", "sind", "seid", "waren"],
      correctAnswer: "sind",
      explanation: "'entkommen' expresses movement/change of state -> wir sind entkommen.",
    },
    {
      id: "ru3-t7",
      kind: "choice",
      promptDe: "Wir warten hier, ___ die Sonne über der Ruine aufgeht.",
      promptHint: "Subordinating conjunction meaning 'until'",
      options: ["bis", "denn", "aber", "oder"],
      correctAnswer: "bis",
      explanation: "'bis' (until) is a subordinating conjunction sending 'aufgeht' to the end.",
    },
    {
      id: "ru3-t8",
      kind: "choice",
      promptDe: "Niemand weiß, ___ sich hinter dem Thron eine Geheimtür befindet.",
      promptHint: "Indirect yes/no question -> 'ob' (whether)",
      options: ["dass", "weil", "ob", "denn"],
      correctAnswer: "ob",
      explanation: "'ob' (whether) introduces an indirect yes/no question with the verb at the end.",
    },
    {
      id: "ru3-t9",
      kind: "word_order",
      promptDe: "Ordne den Nebensatz mit 'nachdem' (Verb ans Ende!):",
      promptHint: "nachdem + subject + object + Partizip II + auxiliary.",
      tiles: ["hat.", "nachdem", "gelöst", "Mira", "Rätsel", "das"],
      correctOrder: ["nachdem", "Mira", "das", "Rätsel", "gelöst", "hat."],
      explanation: "After 'nachdem', the conjugated auxiliary ('hat.') goes to the very end.",
    },
    {
      id: "ru3-t10",
      kind: "word_order",
      promptDe: "Ordne den Final-Satz im Perfekt (Satzklammer!):",
      promptHint: "Subject + haben (pos. 2) + object + Partizip II (end).",
      tiles: ["gerettet.", "Wir", "den", "haben", "Tempel", "großen"],
      correctOrder: ["Wir", "haben", "den", "großen", "Tempel", "gerettet."],
      explanation: "Main clause Perfekt: 'Wir' + 'haben' (pos. 2) + object + 'gerettet.' at the end.",
    },
  ],
};

function findWorldVariantTask(worldLevelId: string, taskId: string): GrammarTask | null {
  const list = WORLD_QUIZ_VARIANTS[worldLevelId];
  if (!list) return null;
  return list.find((t) => t.id === taskId) || null;
}

export function getWorldLevelTasks(worldLevelId: string, fallbackGrammarLevel: number): GrammarTask[] {
  const variant = WORLD_QUIZ_VARIANTS[worldLevelId];
  if (variant) return variant.map((t) => ({ ...t }));
  const clamped = Math.max(1, Math.min(GERMAN_GRAMMAR_STATIONS.length, Math.trunc(fallbackGrammarLevel || 1)));
  return GERMAN_GRAMMAR_STATIONS[clamped - 1].tasks.map((t) => ({ ...t }));
}

export function getPublicWorldLevelStation(
  worldLevelId: string,
  fallbackGrammarLevel: number,
): PublicGrammarStation {
  const clamped = Math.max(1, Math.min(GERMAN_GRAMMAR_STATIONS.length, Math.trunc(fallbackGrammarLevel || 1)));
  const base = GERMAN_GRAMMAR_STATIONS[clamped - 1];
  const tasks = getWorldLevelTasks(worldLevelId, clamped);
  return {
    id: `${base.id}--${worldLevelId}`,
    level: base.level,
    title: base.title,
    placeName: base.placeName,
    topicDe: base.topicDe,
    topicEn: base.topicEn,
    accentColor: base.accentColor,
    x: base.x,
    z: base.z,
    passingScore: base.passingScore,
    isHardcore: Boolean(base.isHardcore),
    tasks: tasks.map((task) => {
      const hintDe = TASK_DE_META[task.id]?.hintDe || task.promptHint;
      return task.kind === "choice"
        ? {
            id: task.id,
            kind: "choice",
            promptDe: task.promptDe,
            promptHint: task.promptHint,
            promptHintDe: hintDe,
            options: task.options,
          }
        : {
            id: task.id,
            kind: "word_order",
            promptDe: task.promptDe,
            promptHint: task.promptHint,
            promptHintDe: hintDe,
            tiles: task.tiles,
          };
    }),
  };
}

export function evaluateWorldTaskAnswer(
  worldLevelId: string,
  fallbackGrammarLevel: number,
  taskId: string,
  rawAnswer: unknown,
): {
  ok: true;
  correct: boolean;
  explanation: string;
  explanationDe: string;
  correctAnswerDisplay: string;
} | {
  ok: false;
  error: string;
} {
  const clamped = Math.max(1, Math.min(GERMAN_GRAMMAR_STATIONS.length, Math.trunc(fallbackGrammarLevel || 1)));
  const base = GERMAN_GRAMMAR_STATIONS[clamped - 1];
  const task =
    findWorldVariantTask(worldLevelId, taskId) ||
    base.tasks.find((t) => t.id === taskId) ||
    null;
  if (!task) return { ok: false, error: "Task not found." };
  const explanationDe = TASK_DE_META[task.id]?.explanationDe || task.explanation;

  if (task.kind === "choice") {
    const submitted = normalizeAnswerString(rawAnswer).toLowerCase();
    const expected = task.correctAnswer.toLowerCase();
    return {
      ok: true,
      correct: submitted === expected,
      explanation: task.explanation,
      explanationDe,
      correctAnswerDisplay: task.correctAnswer,
    };
  }

  const submittedTokens = Array.isArray(rawAnswer)
    ? rawAnswer.map((t) => normalizeAnswerString(t)).filter(Boolean)
    : normalizeAnswerString(rawAnswer)
        .split(" ")
        .filter(Boolean);
  const expectedSentence = task.correctOrder.join(" ");
  const submittedLower = submittedTokens.join(" ").toLowerCase();
  const isAccepted =
    submittedLower === expectedSentence.toLowerCase() ||
    (task.acceptedOrders || []).some((order) => order.join(" ").toLowerCase() === submittedLower);
  return {
    ok: true,
    correct: isAccepted,
    explanation: task.explanation,
    explanationDe,
    correctAnswerDisplay: expectedSentence,
  };
}

export function getStationById(stationId: string): GrammarStationSpec | null {
  return GERMAN_GRAMMAR_STATIONS.find((s) => s.id === stationId) || null;
}

export function getPublicStations(): PublicGrammarStation[] {
  return GERMAN_GRAMMAR_STATIONS.map((st) => ({
    id: st.id,
    level: st.level,
    title: st.title,
    placeName: st.placeName,
    topicDe: st.topicDe,
    topicEn: st.topicEn,
    accentColor: st.accentColor,
    x: st.x,
    z: st.z,
    passingScore: st.passingScore,
    isHardcore: Boolean(st.isHardcore),
    tasks: st.tasks.map((task) => {
      const hintDe = TASK_DE_META[task.id]?.hintDe || task.promptHint;
      return task.kind === "choice"
        ? {
            id: task.id,
            kind: "choice",
            promptDe: task.promptDe,
            promptHint: task.promptHint,
            promptHintDe: hintDe,
            options: task.options,
          }
        : {
            id: task.id,
            kind: "word_order",
            promptDe: task.promptDe,
            promptHint: task.promptHint,
            promptHintDe: hintDe,
            tiles: task.tiles,
          };
    }),
  }));
}

function normalizeAnswerString(val: unknown): string {
  if (typeof val !== "string") return "";
  return val.replace(/\s+/g, " ").trim();
}

export function evaluateTaskAnswer(
  stationId: string,
  taskId: string,
  rawAnswer: unknown,
): {
  ok: true;
  correct: boolean;
  explanation: string;
  explanationDe: string;
  correctAnswerDisplay: string;
} | {
  ok: false;
  error: string;
} {
  const station = getStationById(stationId);
  if (!station) return { ok: false, error: "Station not found." };
  const task = station.tasks.find((t) => t.id === taskId);
  if (!task) return { ok: false, error: "Task not found." };
  const explanationDe = TASK_DE_META[task.id]?.explanationDe || task.explanation;

  if (task.kind === "choice") {
    const submitted = normalizeAnswerString(rawAnswer).toLowerCase();
    const expected = task.correctAnswer.toLowerCase();
    return {
      ok: true,
      correct: submitted === expected,
      explanation: task.explanation,
      explanationDe,
      correctAnswerDisplay: task.correctAnswer,
    };
  }

  const submittedTokens = Array.isArray(rawAnswer)
    ? rawAnswer.map((t) => normalizeAnswerString(t)).filter(Boolean)
    : normalizeAnswerString(rawAnswer)
        .split(" ")
        .filter(Boolean);
  const expectedSentence = task.correctOrder.join(" ");
  const submittedLower = submittedTokens.join(" ").toLowerCase();
  const isAccepted =
    submittedLower === expectedSentence.toLowerCase() ||
    (task.acceptedOrders || []).some((order) => order.join(" ").toLowerCase() === submittedLower);
  return {
    ok: true,
    correct: isAccepted,
    explanation: task.explanation,
    explanationDe,
    correctAnswerDisplay: expectedSentence,
  };
}

export interface EvaluatedStationResult {
  stationId: string;
  level: number;
  correctCount: number;
  totalTasks: number;
  passed: boolean;
  stars: number;
  results: Array<{
    taskId: string;
    correct: boolean;
    explanation: string;
    explanationDe: string;
    correctAnswerDisplay: string;
  }>;
}

export function evaluateStationSubmission(
  stationId: string,
  answersMap: Record<string, unknown>,
): { ok: true; evaluation: EvaluatedStationResult } | { ok: false; error: string } {
  const station = getStationById(stationId);
  if (!station) return { ok: false, error: "Station not found." };

  let correctCount = 0;
  const results: EvaluatedStationResult["results"] = [];
  for (const task of station.tasks) {
    const res = evaluateTaskAnswer(stationId, task.id, answersMap?.[task.id]);
    if (!res.ok) return res;
    if (res.correct) correctCount++;
    results.push({
      taskId: task.id,
      correct: res.correct,
      explanation: res.explanation,
      explanationDe: res.explanationDe,
      correctAnswerDisplay: res.correctAnswerDisplay,
    });
  }

  const totalTasks = station.tasks.length;
  const passed = correctCount >= station.passingScore;
  const stars = !passed ? 0 : correctCount === totalTasks ? 3 : correctCount >= totalTasks - 2 ? 2 : 1;

  return {
    ok: true,
    evaluation: {
      stationId: station.id,
      level: station.level,
      correctCount,
      totalTasks,
      passed,
      stars,
      results,
    },
  };
}

export type GrammarSkillTag =
  | "artikel"
  | "praesens"
  | "akkusativ"
  | "dativ"
  | "genitiv"
  | "perfekt"
  | "nebensatz"
  | "satzbau"
  | "praeposition";

const TASK_SKILL_TAG_OVERRIDES: Record<string, GrammarSkillTag> = {
  "l1-t10": "satzbau",
  "l2-t10": "satzbau",
  "l3-t4": "satzbau",
  "l3-t10": "satzbau",
  "l4-t1": "praeposition",
  "l4-t4": "praeposition",
  "l4-t5": "praeposition",
  "l4-t7": "praeposition",
  "l4-t9": "praeposition",
  "l4-t10": "satzbau",
  "l5-t10": "satzbau",
  "l6-t9": "nebensatz",
  "l6-t10": "nebensatz",
  "l7-t1": "genitiv",
  "l7-t2": "praeposition",
  "l7-t3": "praeposition",
  "l7-t4": "perfekt",
  "l7-t5": "dativ",
  "l7-t6": "perfekt",
  "l7-t7": "nebensatz",
  "l7-t8": "nebensatz",
  "l7-t9": "nebensatz",
  "l7-t10": "perfekt",
  "ic1-t10": "satzbau",
  "lv1-t1": "praeposition",
  "lv1-t2": "praeposition",
  "lv1-t4": "praeposition",
  "lv1-t5": "praeposition",
  "lv1-t6": "praeposition",
  "lv1-t7": "praeposition",
  "lv1-t9": "praeposition",
  "lv1-t10": "satzbau",
  "ru1-t10": "satzbau",
  "ru2-t9": "nebensatz",
  "ru2-t10": "nebensatz",
  "ru3-t1": "genitiv",
  "ru3-t2": "praeposition",
  "ru3-t3": "praeposition",
  "ru3-t4": "dativ",
  "ru3-t5": "perfekt",
  "ru3-t6": "perfekt",
  "ru3-t7": "nebensatz",
  "ru3-t8": "nebensatz",
  "ru3-t9": "nebensatz",
  "ru3-t10": "perfekt",
};

const LEVEL_DEFAULT_SKILL_TAG: Record<number, GrammarSkillTag> = {
  1: "artikel",
  2: "praesens",
  3: "akkusativ",
  4: "dativ",
  5: "perfekt",
  6: "nebensatz",
  7: "satzbau",
};

export function getTaskSkillTag(
  task: Pick<GrammarTask, "id" | "kind"> & { promptDe?: string; promptHint?: string; explanation?: string },
): GrammarSkillTag {
  const override = TASK_SKILL_TAG_OVERRIDES[task.id];
  if (override) return override;

  const match = /^l([1-7])-/.exec(task.id);
  if (match) {
    const level = Number(match[1]);
    if (task.kind === "word_order" && level <= 5) return "satzbau";
    return LEVEL_DEFAULT_SKILL_TAG[level] || "artikel";
  }

  if (task.id.startsWith("ic1-")) return "praesens";
  if (task.id.startsWith("lv1-")) return "dativ";
  if (task.id.startsWith("ru1-")) return "perfekt";
  if (task.id.startsWith("ru2-")) return "nebensatz";
  if (task.id.startsWith("ru3-")) return "satzbau";

  return task.kind === "word_order" ? "satzbau" : "artikel";
}

export interface ScopedBlitzItem {
  id: string;
  stationId: string;
  level: number;
  skillTag: GrammarSkillTag;
  promptDe: string;
  promptHint: string;
  promptHintDe: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  explanationDe: string;
}

export function getScopedBlitzPool(level: number): ScopedBlitzItem[] {
  const clamped = Math.max(1, Math.min(7, Math.trunc(Number.isFinite(level) ? level : 1)));
  const minLevel = Math.max(1, clamped - 1);
  const maxLevel = Math.min(7, clamped);
  const pool: ScopedBlitzItem[] = [];

  for (const station of GERMAN_GRAMMAR_STATIONS) {
    if (station.level < minLevel || station.level > maxLevel) continue;
    for (const task of station.tasks) {
      if (task.kind !== "choice") continue;
      const meta = TASK_DE_META[task.id];
      pool.push({
        id: task.id,
        stationId: station.id,
        level: station.level,
        skillTag: getTaskSkillTag(task),
        promptDe: task.promptDe,
        promptHint: task.promptHint,
        promptHintDe: meta?.hintDe || task.promptHint,
        options: [...task.options],
        correctAnswer: task.correctAnswer,
        explanation: task.explanation,
        explanationDe: meta?.explanationDe || task.explanation,
      });
    }
  }

  return pool;
}

export interface ErrorSpottingBonusTask {
  id: string;
  kind: "error_spotting";
  level: number;
  skillTag: GrammarSkillTag;
  promptDe: string;
  tokens: string[];
  errorIndex: number;
  correction: string;
  explanationDe: string;
}

export interface MorphClozeBonusTask {
  id: string;
  kind: "morph_cloze";
  level: number;
  skillTag: GrammarSkillTag;
  promptDe: string;
  promptHintDe: string;
  target: string;
  acceptedAnswers?: string[];
  quickChars: string[];
  explanationDe: string;
}

export interface SentenceTransformBonusTask {
  id: string;
  kind: "sentence_transform";
  level: number;
  skillTag: GrammarSkillTag;
  promptDe: string;
  sourceSentence: string;
  targetHintDe: string;
  connectorOrTense: string;
  acceptedTransformations: string[];
  explanationDe: string;
}

export type BonusGrammarTask =
  | ErrorSpottingBonusTask
  | MorphClozeBonusTask
  | SentenceTransformBonusTask;

export const BONUS_GRAMMAR_TASKS: BonusGrammarTask[] = [
  // Level 1 — Artikel
  {
    id: "b1-err-1",
    kind: "error_spotting",
    level: 1,
    skillTag: "artikel",
    promptDe: "Finde den Fehler im Artikel:",
    tokens: ["Die", "Mädchen", "liest", "ein", "spannendes", "Buch."],
    errorIndex: 0,
    correction: "Das",
    explanationDe: "Nomen auf -chen sind immer neutral: ‚Das Mädchen‘.",
  },
  {
    id: "b1-cloze-1",
    kind: "morph_cloze",
    level: 1,
    skillTag: "artikel",
    promptDe: "___ Bäume im Park sind im Frühling grün.",
    promptHintDe: "Bestimmter Artikel im Nominativ Plural.",
    target: "Die",
    acceptedAnswers: ["die"],
    quickChars: ["ä", "ö", "ü", "ß"],
    explanationDe: "Im Nominativ Plural haben alle Nomen den Artikel ‚die‘ → Die Bäume.",
  },
  {
    id: "b1-trans-1",
    kind: "sentence_transform",
    level: 1,
    skillTag: "satzbau",
    promptDe: "Setze den Satz in den Plural:",
    sourceSentence: "Der Baum ist groß.",
    targetHintDe: "Beginne mit ‚Die Bäume‘.",
    connectorOrTense: "Plural",
    acceptedTransformations: ["Die Bäume sind groß.", "Die Bäume sind groß"],
    explanationDe: "Plural von ‚der Baum‘ ist ‚die Bäume‘, das Verb wird zu ‚sind‘.",
  },

  // Level 2 — Präsens
  {
    id: "b2-err-1",
    kind: "error_spotting",
    level: 2,
    skillTag: "praesens",
    promptDe: "Finde den Fehler bei der Verbform:",
    tokens: ["Maya", "fahrt", "mit", "dem", "Fahrrad", "zur", "Schule."],
    errorIndex: 1,
    correction: "fährt",
    explanationDe: "‚fahren‘ hat in der 3. Person Singular einen Umlaut (a → ä): ‚Maya fährt‘.",
  },
  {
    id: "b2-cloze-1",
    kind: "morph_cloze",
    level: 2,
    skillTag: "praesens",
    promptDe: "Du ___ heute Morgen dein Zimmer auf.",
    promptHintDe: "Infinitiv: aufräumen (2. Person Singular, mit Umlaut!).",
    target: "räumst",
    quickChars: ["ä", "ö", "ü", "ß"],
    explanationDe: "Bei ‚du‘ erhält ‚räumen‘ die Endung -st und behält den Umlaut ä → räumst.",
  },
  {
    id: "b2-trans-1",
    kind: "sentence_transform",
    level: 2,
    skillTag: "satzbau",
    promptDe: "Forme die Aussage in eine Ja/Nein-Frage um:",
    sourceSentence: "Tom liest gern Comics.",
    targetHintDe: "Das konjugierte Verb steht auf Position 1.",
    connectorOrTense: "Frage",
    acceptedTransformations: ["Liest Tom gern Comics?", "Liest Tom gern Comics"],
    explanationDe: "In einer Ja/Nein-Frage rückt das Verb an den Satzanfang: ‚Liest Tom gern Comics?‘",
  },

  // Level 3 — Akkusativ
  {
    id: "b3-err-1",
    kind: "error_spotting",
    level: 3,
    skillTag: "akkusativ",
    promptDe: "Finde den Fall-Fehler im Akkusativ:",
    tokens: ["Ich", "suche", "der", "blauen", "Stift", "im", "Regal."],
    errorIndex: 2,
    correction: "den",
    explanationDe: "Nach ‚suchen‘ steht der Akkusativ maskulin: der → ‚den‘ blauen Stift.",
  },
  {
    id: "b3-cloze-1",
    kind: "morph_cloze",
    level: 3,
    skillTag: "akkusativ",
    promptDe: "Anna kauft ein___ neuen Rucksack.",
    promptHintDe: "Akkusativ-Endung für ‚der Rucksack‘ (maskulin).",
    target: "en",
    acceptedAnswers: ["einen"],
    quickChars: ["ä", "ö", "ü", "ß"],
    explanationDe: "Im Akkusativ maskulin endet der unbestimmte Artikel auf -en → einen Rucksack.",
  },
  {
    id: "b3-trans-1",
    kind: "sentence_transform",
    level: 3,
    skillTag: "akkusativ",
    promptDe: "Formuliere den Satz mit ‚es gibt‘:",
    sourceSentence: "Hier ist ein Roboter.",
    targetHintDe: "Achtung: ‚es gibt‘ verlangt den Akkusativ!",
    connectorOrTense: "es gibt",
    acceptedTransformations: ["Hier gibt es einen Roboter.", "Hier gibt es einen Roboter", "Es gibt hier einen Roboter.", "Es gibt hier einen Roboter"],
    explanationDe: "Nach ‚es gibt‘ ändert sich maskulin Nominativ (ein) zu Akkusativ (einen).",
  },

  // Level 4 — Dativ & Präpositionen
  {
    id: "b4-err-1",
    kind: "error_spotting",
    level: 4,
    skillTag: "dativ",
    promptDe: "Finde den Fehler nach ‚helfen‘:",
    tokens: ["Tim", "hilft", "die", "Kindern", "im", "Garten."],
    errorIndex: 2,
    correction: "den",
    explanationDe: "‚helfen‘ verlangt den Dativ. Im Dativ Plural heißt der Artikel ‚den‘ (den Kindern).",
  },
  {
    id: "b4-cloze-1",
    kind: "morph_cloze",
    level: 4,
    skillTag: "praeposition",
    promptDe: "Wir fahren jeden Tag mit d___ Bus.",
    promptHintDe: "Endung nach ‚mit‘ (Dativ maskulin: der Bus).",
    target: "em",
    acceptedAnswers: ["dem"],
    quickChars: ["ä", "ö", "ü", "ß"],
    explanationDe: "‚mit‘ verlangt immer den Dativ: der Bus → mit dem Bus.",
  },
  {
    id: "b4-trans-1",
    kind: "sentence_transform",
    level: 4,
    skillTag: "praeposition",
    promptDe: "Verbinde mit ‚seit‘ im Dativ:",
    sourceSentence: "Lea wohnt auf der Insel. (ein Jahr)",
    targetHintDe: "Nutze ‚seit‘ + Dativ von ‚ein Jahr‘.",
    connectorOrTense: "seit",
    acceptedTransformations: [
      "Lea wohnt seit einem Jahr auf der Insel.",
      "Lea wohnt seit einem Jahr auf der Insel",
      "Seit einem Jahr wohnt Lea auf der Insel.",
      "Seit einem Jahr wohnt Lea auf der Insel",
    ],
    explanationDe: "Nach ‚seit‘ steht der Dativ: das Jahr → seit einem Jahr.",
  },

  // Level 5 — Perfekt
  {
    id: "b5-err-1",
    kind: "error_spotting",
    level: 5,
    skillTag: "perfekt",
    promptDe: "Finde den Fehler im Perfekt:",
    tokens: ["Sofia", "hat", "sehr", "früh", "nach", "Hause", "gegangen."],
    errorIndex: 1,
    correction: "ist",
    explanationDe: "‚gehen‘ drückt eine Bewegung aus und bildet das Perfekt mit ‚sein‘: ‚Sofia ist ... gegangen‘.",
  },
  {
    id: "b5-cloze-1",
    kind: "morph_cloze",
    level: 5,
    skillTag: "perfekt",
    promptDe: "Hast du die E-Mail schon ___?",
    promptHintDe: "Partizip II von ‚schreiben‘.",
    target: "geschrieben",
    quickChars: ["ä", "ö", "ü", "ß"],
    explanationDe: "‚schreiben‘ ist unregelmäßig → Partizip II lautet ‚geschrieben‘.",
  },
  {
    id: "b5-trans-1",
    kind: "sentence_transform",
    level: 5,
    skillTag: "perfekt",
    promptDe: "Setze den Satz ins Perfekt:",
    sourceSentence: "Wir spielen am Strand.",
    targetHintDe: "Hilfsverb ‚haben‘ + Partizip II am Ende.",
    connectorOrTense: "Perfekt",
    acceptedTransformations: [
      "Wir haben am Strand gespielt.",
      "Wir haben am Strand gespielt",
    ],
    explanationDe: "Satzklammer im Perfekt: ‚haben‘ auf Pos. 2, ‚gespielt.‘ ganz am Ende.",
  },

  // Level 6 — Nebensätze
  {
    id: "b6-err-1",
    kind: "error_spotting",
    level: 6,
    skillTag: "nebensatz",
    promptDe: "Finde das falsche Wort im Nebensatz:",
    tokens: ["Wir", "bleiben", "hier,", "denn", "es", "stark", "regnet."],
    errorIndex: 3,
    correction: "weil",
    explanationDe: "Das Verb ‚regnet‘ steht am Satzende — deshalb braucht man ‚weil‘ (nicht ‚denn‘).",
  },
  {
    id: "b6-cloze-1",
    kind: "morph_cloze",
    level: 6,
    skillTag: "nebensatz",
    promptDe: "Ich lerne Deutsch, ___ ich nach Wien reisen möchte.",
    promptHintDe: "Kausale Konjunktion mit Verb am Satzende.",
    target: "weil",
    quickChars: ["ä", "ö", "ü", "ß"],
    explanationDe: "‚weil‘ nennt einen Grund und schickt das konjugierte Verb (‚möchte‘) ans Ende.",
  },
  {
    id: "b6-trans-1",
    kind: "sentence_transform",
    level: 6,
    skillTag: "nebensatz",
    promptDe: "Verbinde die Sätze mit ‚weil‘:",
    sourceSentence: "Ich bleibe zu Hause. Es regnet stark.",
    targetHintDe: "Schicke ‚regnet‘ im Nebensatz ganz ans Ende!",
    connectorOrTense: "weil",
    acceptedTransformations: [
      "Ich bleibe zu Hause, weil es stark regnet.",
      "Ich bleibe zu Hause, weil es stark regnet",
    ],
    explanationDe: "Nach ‚weil‘ wandert das konjugierte Verb ‚regnet‘ an das Ende des Nebensatzes.",
  },

  // Level 7 — Genitiv, Wechselpräpositionen & komplexe Nebensätze
  {
    id: "b7-err-1",
    kind: "error_spotting",
    level: 7,
    skillTag: "genitiv",
    promptDe: "Finde den Fehler nach ‚trotz‘:",
    tokens: ["Trotz", "den", "starken", "Windes", "rennt", "Mira", "weiter."],
    errorIndex: 1,
    correction: "des",
    explanationDe: "‚trotz‘ steht im Standarddeutschen mit Genitiv maskulin: ‚Trotz des starken Windes‘.",
  },
  {
    id: "b7-cloze-1",
    kind: "morph_cloze",
    level: 7,
    skillTag: "perfekt",
    promptDe: "Er hat das Rätsel in drei Sekunden ___.",
    promptHintDe: "Partizip II von ‚entschärfen‘ (kein ge-!).",
    target: "entschärft",
    quickChars: ["ä", "ö", "ü", "ß"],
    explanationDe: "Untrennbare Vorsilben wie ‚ent-‘ erhalten kein ‚ge-‘ → entschärft.",
  },
  {
    id: "b7-trans-1",
    kind: "sentence_transform",
    level: 7,
    skillTag: "nebensatz",
    promptDe: "Forme den Satz mit ‚ob‘ um:",
    sourceSentence: "Schaffen wir das Finale? Ich frage mich das.",
    targetHintDe: "Starte mit ‚Ich frage mich, ob ...‘",
    connectorOrTense: "ob",
    acceptedTransformations: [
      "Ich frage mich, ob wir das Finale schaffen.",
      "Ich frage mich, ob wir das Finale schaffen",
    ],
    explanationDe: "Indirekte Ja/Nein-Fragen werden mit ‚ob‘ eingeleitet; das Verb steht am Ende.",
  },
];

export function getBonusTaskPool(level: number): BonusGrammarTask[] {
  const clamped = Math.max(1, Math.min(7, Math.trunc(Number.isFinite(level) ? level : 1)));
  const minLevel = Math.max(1, clamped - 1);
  const maxLevel = Math.min(7, clamped);
  return BONUS_GRAMMAR_TASKS.filter((task) => task.level >= minLevel && task.level <= maxLevel);
}

// ---------------------------------------------------------------------------
// Wave 3 — 3-Lane Sorting Gauntlet, Visual Preposition SVG & Micro-Dialogues
// ---------------------------------------------------------------------------

export interface SortingGauntletItem {
  id: string;
  labelDe: string;
  lane: string;
  explanationDe: string;
}

export interface SortingGauntletSet {
  id: string;
  titleDe: string;
  skillTag: GrammarSkillTag;
  lanes: string[];
  items: SortingGauntletItem[];
}

export const SORTING_GAUNTLET_SETS: SortingGauntletSet[] = [
  {
    id: "sort-artikel",
    titleDe: "Artikel-Sortierer: der / die / das",
    skillTag: "artikel",
    lanes: ["der", "die", "das"],
    items: [
      { id: "sa-1", labelDe: "___ Hund", lane: "der", explanationDe: "‚Hund‘ ist maskulin Singular → der Hund." },
      { id: "sa-2", labelDe: "___ Sonne", lane: "die", explanationDe: "Nomen auf -e sind oft feminin → die Sonne." },
      { id: "sa-3", labelDe: "___ Mädchen", lane: "das", explanationDe: "Alle Nomen auf -chen sind neutral → das Mädchen." },
      { id: "sa-4", labelDe: "___ Lehrer", lane: "der", explanationDe: "Personen auf -er sind meist maskulin → der Lehrer." },
      { id: "sa-5", labelDe: "___ Bäume (Pl.)", lane: "die", explanationDe: "Alle Plural-Nomen im Nominativ nehmen ‚die‘ → die Bäume." },
      { id: "sa-6", labelDe: "___ Buch", lane: "das", explanationDe: "‚Buch‘ ist neutral Singular → das Buch." },
      { id: "sa-7", labelDe: "___ Vulkan", lane: "der", explanationDe: "‚Vulkan‘ ist maskulin → der Vulkan." },
      { id: "sa-8", labelDe: "___ Brücke", lane: "die", explanationDe: "‚Brücke‘ endet auf -e und ist feminin → die Brücke." },
      { id: "sa-9", labelDe: "___ Rätsel", lane: "das", explanationDe: "‚Rätsel‘ ist neutral → das Rätsel." },
    ],
  },
  {
    id: "sort-kasus",
    titleDe: "Kasus-Weiche: Akkusativ / Dativ",
    skillTag: "praeposition",
    lanes: ["Akkusativ", "Dativ"],
    items: [
      { id: "sk-1", labelDe: "mit ___ Bus (dem)", lane: "Dativ", explanationDe: "‚mit‘ verlangt immer den Dativ → mit dem Bus." },
      { id: "sk-2", labelDe: "Ich suche ___ Stift (den)", lane: "Akkusativ", explanationDe: "‚suchen‘ verlangt ein Akkusativobjekt → den Stift." },
      { id: "sk-3", labelDe: "Tim hilft ___ Kindern (den)", lane: "Dativ", explanationDe: "‚helfen‘ steht immer mit Dativ → den Kindern." },
      { id: "sk-4", labelDe: "Es gibt ___ Roboter (einen)", lane: "Akkusativ", explanationDe: "‚es gibt‘ löst immer Akkusativ aus → einen Roboter." },
      { id: "sk-5", labelDe: "nach ___ Unterricht (dem)", lane: "Dativ", explanationDe: "‚nach‘ ist eine Dativ-Präposition → nach dem Unterricht." },
      { id: "sk-6", labelDe: "Wir brauchen ___ Tisch (einen)", lane: "Akkusativ", explanationDe: "‚brauchen‘ verlangt den Akkusativ → einen Tisch." },
      { id: "sk-7", labelDe: "Das Buch liegt auf ___ Turm (dem)", lane: "Dativ", explanationDe: "Statischer Ort (Wo?) nach ‚auf‘ → Dativ (dem)." },
      { id: "sk-8", labelDe: "Er legt das Seil auf ___ Stein (den)", lane: "Akkusativ", explanationDe: "Richtung (Wohin?) nach ‚auf‘ → Akkusativ (den)." },
    ],
  },
  {
    id: "sort-perfekt-aux",
    titleDe: "Perfekt-Express: haben / sein",
    skillTag: "perfekt",
    lanes: ["haben", "sein"],
    items: [
      { id: "sp-1", labelDe: "___ gespielt", lane: "haben", explanationDe: "Aktivität ohne Ortswechsel → haben gespielt." },
      { id: "sp-2", labelDe: "___ gegangen", lane: "sein", explanationDe: "Bewegung von A nach B → ist gegangen." },
      { id: "sp-3", labelDe: "___ geschrieben", lane: "haben", explanationDe: "Transitives Verb mit Objekt → haben geschrieben." },
      { id: "sp-4", labelDe: "___ gefahren", lane: "sein", explanationDe: "Ortswechsel mit ‚fahren‘ → ist gefahren." },
      { id: "sp-5", labelDe: "___ eingeschlafen", lane: "sein", explanationDe: "Zustandswechsel (wach → schlafend) → ist eingeschlafen." },
      { id: "sp-6", labelDe: "___ gekocht", lane: "haben", explanationDe: "Handlung ohne Ortswechsel → haben gekocht." },
      { id: "sp-7", labelDe: "___ geblieben", lane: "sein", explanationDe: "Ausnahme ‚bleiben‘ bildet Perfekt mit ‚sein‘ → ist geblieben." },
      { id: "sp-8", labelDe: "___ fotografiert", lane: "haben", explanationDe: "Handlung mit Objekt → haben fotografiert." },
    ],
  },
];

export type PrepositionRelation =
  | "auf"
  | "unter"
  | "in"
  | "neben"
  | "hinter"
  | "vor"
  | "über"
  | "zwischen";

export interface PrepositionSvgTask {
  id: string;
  relation: PrepositionRelation;
  caseType: "akkusativ" | "dativ";
  skillTag: GrammarSkillTag;
  promptDe: string;
  options: string[];
  correctAnswer: string;
  explanationDe: string;
}

export const PREPOSITION_SVG_TASKS: PrepositionSvgTask[] = [
  {
    id: "prep-1",
    relation: "auf",
    caseType: "dativ",
    skillTag: "praeposition",
    promptDe: "Wo liegt die Kugel? Die Kugel liegt ___ dem Würfel.",
    options: ["auf", "unter", "neben", "hinter"],
    correctAnswer: "auf",
    explanationDe: "Statische Lage oben auf der Fläche (Wo?) → ‚auf‘ + Dativ (dem Würfel).",
  },
  {
    id: "prep-2",
    relation: "unter",
    caseType: "dativ",
    skillTag: "praeposition",
    promptDe: "Wo versteckt sich der Stern? Der Stern liegt ___ dem Würfel.",
    options: ["auf", "unter", "über", "vor"],
    correctAnswer: "unter",
    explanationDe: "Direkt darunter (Wo?) → ‚unter‘ + Dativ (dem Würfel).",
  },
  {
    id: "prep-3",
    relation: "in",
    caseType: "akkusativ",
    skillTag: "praeposition",
    promptDe: "Wohin springt der Ball? Der Ball springt ___ den Würfel.",
    options: ["in", "neben", "hinter", "zwischen"],
    correctAnswer: "in",
    explanationDe: "Bewegung ins Innere (Wohin?) → ‚in‘ + Akkusativ (den Würfel).",
  },
  {
    id: "prep-4",
    relation: "neben",
    caseType: "dativ",
    skillTag: "praeposition",
    promptDe: "Wo steht die Figur? Die Figur steht ___ dem Würfel.",
    options: ["auf", "in", "neben", "über"],
    correctAnswer: "neben",
    explanationDe: "Seitlich daneben (Wo?) → ‚neben‘ + Dativ (dem Würfel).",
  },
  {
    id: "prep-5",
    relation: "hinter",
    caseType: "akkusativ",
    skillTag: "praeposition",
    promptDe: "Wohin rollt der Ball? Der Ball rollt ___ den Würfel.",
    options: ["vor", "hinter", "unter", "in"],
    correctAnswer: "hinter",
    explanationDe: "Richtung nach hinten (Wohin?) → ‚hinter‘ + Akkusativ (den Würfel).",
  },
  {
    id: "prep-6",
    relation: "vor",
    caseType: "dativ",
    skillTag: "praeposition",
    promptDe: "Wo wartet der Läufer? Der Läufer wartet ___ dem Würfel.",
    options: ["hinter", "vor", "über", "zwischen"],
    correctAnswer: "vor",
    explanationDe: "Feste Position davor (Wo?) → ‚vor‘ + Dativ (dem Würfel).",
  },
  {
    id: "prep-7",
    relation: "über",
    caseType: "akkusativ",
    skillTag: "praeposition",
    promptDe: "Wohin fliegt der Pfeil? Der Pfeil fliegt ___ den Würfel.",
    options: ["unter", "in", "über", "neben"],
    correctAnswer: "über",
    explanationDe: "Bewegung oben hinweg (Wohin?) → ‚über‘ + Akkusativ (den Würfel).",
  },
  {
    id: "prep-8",
    relation: "zwischen",
    caseType: "dativ",
    skillTag: "praeposition",
    promptDe: "Wo schwebt der Kristall? Der Kristall schwebt ___ den beiden Würfeln.",
    options: ["auf", "unter", "hinter", "zwischen"],
    correctAnswer: "zwischen",
    explanationDe: "In der Mitte von zwei Objekten (Wo?) → ‚zwischen‘ + Dativ Plural (den Würfeln).",
  },
];

export interface MicroDialogueTask {
  id: string;
  level: number;
  skillTag: GrammarSkillTag;
  speakerA: string;
  lineA: string;
  lineBTemplate: string;
  options: string[];
  correctAnswer: string;
  explanationDe: string;
}

export const MICRO_DIALOGUE_TASKS: MicroDialogueTask[] = [
  {
    id: "dlg-1",
    level: 1,
    skillTag: "artikel",
    speakerA: "Totem-Wächter",
    lineA: "Stopp! Wie heißt der richtige Artikel für ‚Mädchen‘?",
    lineBTemplate: "Das ist leicht: ___ Mädchen liest ein Buch!",
    options: ["Der", "Die", "Das", "Den"],
    correctAnswer: "Das",
    explanationDe: "Nomen auf -chen sind im Deutschen immer neutral → Das Mädchen.",
  },
  {
    id: "dlg-2",
    level: 2,
    skillTag: "praesens",
    speakerA: "Bäckerin",
    lineA: "Hilfst du mir kurz? Was machst du jeden Morgen?",
    lineBTemplate: "Ich ___ immer frische Brötchen zum Frühstück.",
    options: ["kaufe", "kaufst", "kauft", "kaufen"],
    correctAnswer: "kaufe",
    explanationDe: "Mit ‚ich‘ enden regelmäßige Verben im Präsens auf -e → ich kaufe.",
  },
  {
    id: "dlg-3",
    level: 3,
    skillTag: "akkusativ",
    speakerA: "Eis-Golem",
    lineA: "Was brauchst du, um über meine Brücke zu kommen?",
    lineBTemplate: "Ich brauche ___ warmen Schal und Mut!",
    options: ["ein", "eine", "einen", "einem"],
    correctAnswer: "einen",
    explanationDe: "Nach ‚brauchen‘ steht der Akkusativ maskulin: der Schal → einen warmen Schal.",
  },
  {
    id: "dlg-4",
    level: 4,
    skillTag: "dativ",
    speakerA: "Lava-Forscherin",
    lineA: "Wem hast du gestern den roten Helm gegeben?",
    lineBTemplate: "Ich habe ihn ___ kleinen Bruder gegeben.",
    options: ["mein", "meinen", "meinem", "meiner"],
    correctAnswer: "meinem",
    explanationDe: "Der Empfänger steht im Dativ maskulin → meinem kleinen Bruder.",
  },
  {
    id: "dlg-5",
    level: 5,
    skillTag: "perfekt",
    speakerA: "Ruinen-Bote",
    lineA: "Wie seid ihr so schnell durch den Tempel gekommen?",
    lineBTemplate: "Wir ___ ohne Pause bis zum Tor gerannt!",
    options: ["haben", "sind", "seid", "hatten"],
    correctAnswer: "sind",
    explanationDe: "‚rennen‘ drückt eine schnelle Bewegung aus → Perfekt mit ‚sein‘ (wir sind gerannt).",
  },
  {
    id: "dlg-6",
    level: 6,
    skillTag: "nebensatz",
    speakerA: "Meister-Drache",
    lineA: "Warum rennst du weiter, obwohl der Boden brennt?",
    lineBTemplate: "Ich renne weiter, ___ ich die Krone gewinnen will!",
    options: ["denn", "weil", "aber", "oder"],
    correctAnswer: "weil",
    explanationDe: "Das konjugierte Verb ‚will‘ steht am Satzende → subord. Konjunktion ‚weil‘.",
  },
];

// ---------------------------------------------------------------------------
// Wave 3 — Leitner Spaced-Repetition "Fehler-Tresor" (Boxes 1–5)
// ---------------------------------------------------------------------------

export const LEITNER_INTERVALS_MS: Record<number, number> = {
  1: 0,
  2: 24 * 60 * 60 * 1000,
  3: 3 * 24 * 60 * 60 * 1000,
  4: 7 * 24 * 60 * 60 * 1000,
  5: 14 * 24 * 60 * 60 * 1000,
};

export interface LeitnerEntry {
  box: 1 | 2 | 3 | 4 | 5;
  attempts: number;
  correctCount: number;
  lastReviewedMs: number;
  nextDueMs: number;
}

export type LeitnerState = Record<string, LeitnerEntry>;

export function createLeitnerState(initial?: Record<string, Partial<LeitnerEntry>>): LeitnerState {
  const state: LeitnerState = {};
  if (!initial || typeof initial !== "object") return state;
  for (const [id, raw] of Object.entries(initial)) {
    if (!id || !raw) continue;
    const rawBox = Math.trunc(Number(raw.box) || 1);
    const box = Math.max(1, Math.min(5, rawBox)) as 1 | 2 | 3 | 4 | 5;
    state[id] = {
      box,
      attempts: Math.max(0, Math.trunc(Number(raw.attempts) || 0)),
      correctCount: Math.max(0, Math.trunc(Number(raw.correctCount) || 0)),
      lastReviewedMs: Number.isFinite(raw.lastReviewedMs) ? Number(raw.lastReviewedMs) : 0,
      nextDueMs: Number.isFinite(raw.nextDueMs) ? Number(raw.nextDueMs) : 0,
    };
  }
  return state;
}

export function recordLeitnerResult(
  state: LeitnerState,
  itemId: string,
  correct: boolean,
  nowMs: number = Date.now(),
): LeitnerState {
  const prev = state[itemId];
  const prevBox = prev ? prev.box : 1;
  const nextBox = (correct ? Math.min(5, prevBox + 1) : 1) as 1 | 2 | 3 | 4 | 5;
  const interval = LEITNER_INTERVALS_MS[nextBox] ?? 0;
  return {
    ...state,
    [itemId]: {
      box: nextBox,
      attempts: (prev ? prev.attempts : 0) + 1,
      correctCount: (prev ? prev.correctCount : 0) + (correct ? 1 : 0),
      lastReviewedMs: nowMs,
      nextDueMs: correct ? nowMs + interval : nowMs,
    },
  };
}

export function getLeitnerDueIds(state: LeitnerState, nowMs: number = Date.now()): string[] {
  return Object.entries(state)
    .filter(([, entry]) => entry.nextDueMs <= nowMs)
    .sort((a, b) => a[1].box - b[1].box || a[1].nextDueMs - b[1].nextDueMs || a[0].localeCompare(b[0]))
    .map(([id]) => id);
}

// ---------------------------------------------------------------------------
// Wave 4 — Diagnostic Adaptive Scaffolding & Kasus Color Cues
// ---------------------------------------------------------------------------

export interface KasusCueMeta {
  labelDe: string;
  color: string;
  bgColor: string;
  questionWord: string;
}

export const KASUS_CUE_COLORS: Record<"nominativ" | "akkusativ" | "dativ" | "genitiv", KasusCueMeta> = {
  nominativ: {
    labelDe: "Nominativ",
    color: "#2563eb",
    bgColor: "rgba(37, 99, 235, 0.14)",
    questionWord: "Wer oder was?",
  },
  akkusativ: {
    labelDe: "Akkusativ",
    color: "#ea580c",
    bgColor: "rgba(234, 88, 12, 0.14)",
    questionWord: "Wen oder was?",
  },
  dativ: {
    labelDe: "Dativ",
    color: "#7c3aed",
    bgColor: "rgba(124, 58, 237, 0.14)",
    questionWord: "Wem?",
  },
  genitiv: {
    labelDe: "Genitiv",
    color: "#16a34a",
    bgColor: "rgba(22, 163, 74, 0.14)",
    questionWord: "Wessen?",
  },
};

export function getKasusCueColor(skillTag: string): KasusCueMeta | null {
  const key = String(skillTag || "").toLowerCase();
  if (key === "artikel" || key === "nominativ") return KASUS_CUE_COLORS.nominativ;
  if (key === "akkusativ") return KASUS_CUE_COLORS.akkusativ;
  if (key === "dativ" || key === "praeposition") return KASUS_CUE_COLORS.dativ;
  if (key === "genitiv") return KASUS_CUE_COLORS.genitiv;
  return null;
}

export interface IsomorphicTaskMatch {
  source: "station" | "world_variant" | "bonus";
  skillTag: GrammarSkillTag;
  id: string;
  promptDe: string;
  promptHintDe: string;
  explanationDe: string;
  task: GrammarTask | BonusGrammarTask;
}

export function getIsomorphicTaskForSkill(
  skillTag: GrammarSkillTag,
  excludeIds: Iterable<string> = [],
): IsomorphicTaskMatch | null {
  const excluded = new Set<string>(excludeIds);

  for (const st of GERMAN_GRAMMAR_STATIONS) {
    for (const task of st.tasks) {
      if (excluded.has(task.id)) continue;
      if (getTaskSkillTag(task) !== skillTag) continue;
      const meta = TASK_DE_META[task.id];
      return {
        source: "station",
        skillTag,
        id: task.id,
        promptDe: task.promptDe,
        promptHintDe: meta?.hintDe || task.promptHint,
        explanationDe: meta?.explanationDe || task.explanation,
        task,
      };
    }
  }

  for (const variantList of Object.values(WORLD_QUIZ_VARIANTS)) {
    for (const task of variantList) {
      if (excluded.has(task.id)) continue;
      if (getTaskSkillTag(task) !== skillTag) continue;
      const meta = TASK_DE_META[task.id];
      return {
        source: "world_variant",
        skillTag,
        id: task.id,
        promptDe: task.promptDe,
        promptHintDe: meta?.hintDe || task.promptHint,
        explanationDe: meta?.explanationDe || task.explanation,
        task,
      };
    }
  }

  for (const task of BONUS_GRAMMAR_TASKS) {
    if (excluded.has(task.id)) continue;
    if (task.skillTag !== skillTag) continue;
    const hintDe =
      task.kind === "morph_cloze"
        ? task.promptHintDe
        : task.kind === "sentence_transform"
          ? task.targetHintDe
          : task.promptDe;
    return {
      source: "bonus",
      skillTag,
      id: task.id,
      promptDe: task.promptDe,
      promptHintDe: hintDe,
      explanationDe: task.explanationDe,
      task,
    };
  }

  return null;
}


