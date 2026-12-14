/**
 * Oferta online na start sezonu 2027: trzy typy Antila (decyzja Macieja, 14.12.2026).
 * Opisy i parametry: plik „Antila 24.docx” od Macieja, ujednolicone do tych samych sekcji.
 * Ceny (zł/doba, okresy P0..P9): cennik szatanek.pl dla danego rocznika.
 * Liczba egzemplarzy, jednakowy rocznik i cena w typie, wyposażenie i kaucje: potwierdzone przez Macieja.
 */
import type { SizeClass } from "@prisma/client";
import type { YachtSection, YachtSpecs } from "../src/lib/domain/yacht-specs";

export interface FleetType {
  slug: string;
  model: string;
  shortName: string;
  years: string;
  berths: string;
  maxPeople: number;
  units: number;
  prices: number[];
  deposit: number;
  size: SizeClass;
  photo: string;
  lead: string;
  specs: YachtSpecs;
  sections: YachtSection[];
  features: string[];
}

export const FLEET: FleetType[] = [
  {
    slug: "antila-24-4-vip-2017-2019",
    model: "Antila 24.4 VIP",
    shortName: "Antila 24.4",
    years: "2017–2019",
    berths: "6+2",
    maxPeople: 8,
    units: 8,
    prices: [310, 440, 310, 440, 330, 400, 440, 400, 330, 300],
    deposit: 1000,
    size: "UP_TO_9M",
    photo: "/jachty/antila-24-4.jpg",
    lead: "Szybki i zwrotny jacht dla załogi do 8 osób – jeden z najczęściej wybieranych na szlaku Wielkich Jezior Mazurskich.",
    specs: {
      closedCabins: 0,
      engine: "zaburtowy Tohatsu 6 KM",
      lengthM: 7.35,
      beamM: 2.7,
      draftMinM: 0.32,
      draftMaxM: 1.36,
      cabinHeightM: 1.88,
      sailAreaM2: 30,
      keel: "obrotowy",
      rudder: "płetwa na pawęży, podnoszona",
      steering: "rumpel",
    },
    sections: [
      {
        title: "Na wodzie",
        text: "Duża powierzchnia żagli, dobrze wyprofilowany kadłub i masa poniżej 2 ton sprawiają, że Antila 24.4 płynie szybko już przy słabym wietrze. To zupełnie nowa konstrukcja – z poprzedniczką, Antilą 24, łączą ją tylko zbliżone wymiary. Małe zanurzenie oraz podnoszone miecz i płetwa sterowa pozwalają dopłynąć w każdy zakątek Mazur i stanąć przy brzegu. Sprawdzi się w rejsie turystycznym i w regatach.",
      },
      {
        title: "Kokpit i pokład",
        text: "Kokpit jest wygodny nawet dla ośmiu osób, ma pojemne bakisty i wyprofilowane oparcia. Wygięty rumpel daje sternikowi więcej miejsca na nogi, a układ osprzętu pozwala prowadzić jacht nawet jednej osobie. Nadbudówka nie zasłania widoku na akwen. Silnik Tohatsu 6 KM wystarcza do manewrów w porcie i przejść w bezwietrzne dni, a zejście do wody ułatwia drabinka na rufie.",
      },
      {
        title: "Wnętrze",
        text: "Jasne i funkcjonalne: dwuosobowe kabiny na dziobie i rufie (bez drzwi) oraz messa z jaskółkami, półkami i schowkami pod materacami. W kambuzie dwupalnikowa kuchenka, lodówka, umywalka i szafki. Wentylację zapewniają forluk, świetlik i otwierane okienko nad kambuzem. W kingstonie miejsce na toaletę chemiczną, umywalka i szafki.",
      },
    ],
    features: ["lodówka", "ogrzewanie", "kuchenka 2-palnikowa", "kingston (WC chemiczne)", "drabinka rufowa", "podnoszony ster i miecz"],
  },
  {
    slug: "antila-27-vip-2013-2015",
    model: "Antila 27 VIP",
    shortName: "Antila 27",
    years: "2013–2015",
    berths: "8+2",
    maxPeople: 10,
    units: 10,
    prices: [380, 510, 390, 530, 450, 490, 530, 490, 400, 330],
    deposit: 1500,
    size: "UP_TO_9M",
    photo: "/jachty/antila-27.jpg",
    lead: "Najchętniej wybierany jacht turystyczny na Mazurach: 3 zamykane kabiny i miejsce dla 10 osób przy rozmiarze, który łatwo prowadzić.",
    specs: {
      closedCabins: 3,
      engine: "zaburtowy Yamaha 8–9,9 KM",
      lengthM: 8.85,
      beamM: 2.98,
      draftMinM: 0.39,
      draftMaxM: 1.65,
      cabinHeightM: 1.85,
      sailAreaM2: 38,
      keel: "obrotowy",
      rudder: "płetwa na pawęży, podnoszona",
      steering: "rumpel",
    },
    sections: [
      {
        title: "Na wodzie",
        text: "Odpowiedni balast i duża powierzchnia żagli dają szybką żeglugę już przy słabym wietrze, a rozmiar pozwala sprawnie manewrować w ciasnych portach. Podnoszona płetwa sterowa, silnik zaburtowy i małe zanurzenie pozwalają stawać na dziko i podchodzić do brzegu w wielu miejscach na Mazurach. Model produkowany od 2009 roku i stale ulepszany; przy odpowiednim doświadczeniu można nim żeglować nawet w pojedynkę.",
      },
      {
        title: "Kokpit i pokład",
        text: "Szeroki kokpit z dwiema bakistami i achterpikiem, a dodatkowe siedziska na koszach rufowych zwiększają wygodę całej załogi. Na rufie silnik zaburtowy Yamaha 8–9,9 KM.",
      },
      {
        title: "Wnętrze",
        text: "Trzy zamykane kabiny z półkami, jaskółkami i schowkami pod materacami – komfort zbliżony do większych Antil 30 i 33. W kambuzie dwupalnikowa kuchenka, lodówka, zlew i szafki na naczynia. W kingstonie miejsce na toaletę chemiczną, umywalka i jaskółki.",
      },
    ],
    features: ["lodówka", "ogrzewanie", "kuchenka 2-palnikowa", "kingston (WC chemiczne)", "3 zamykane kabiny", "podnoszony ster i miecz"],
  },
  {
    slug: "antila-30-vip-2020-2021",
    model: "Antila 30 VIP",
    shortName: "Antila 30",
    years: "2020–2021",
    berths: "8+2",
    maxPeople: 10,
    units: 4,
    prices: [680, 850, 680, 850, 720, 790, 870, 780, 700, 650],
    deposit: 1500,
    size: "OVER_9M",
    photo: "/jachty/antila-30.jpg",
    lead: "Największy jacht w ofercie: 3 kabiny dla 10 osób, silnik stacjonarny i ster strumieniowy, który bardzo ułatwia cumowanie.",
    specs: {
      closedCabins: 3,
      engine: "stacjonarny Yanmar 14 KM + ster strumieniowy",
      lengthM: 9.45,
      beamM: 3.2,
      draftMinM: 0.44,
      draftMaxM: 1.79,
      cabinHeightM: 1.91,
      sailAreaM2: 41,
      keel: "obrotowy",
      rudder: "głębinowy",
      steering: "koło sterowe",
    },
    sections: [
      {
        title: "Na wodzie",
        text: "Dobre proporcje kadłuba i nadbudówki łączą szybkość z łatwością prowadzenia – jacht dla początkujących i dla doświadczonych żeglarzy. Wbudowany silnik Yanmar 14 KM i ster strumieniowy bardzo ułatwiają cumowanie nawet w najciaśniejszych miejscach szlaku Wielkich Jezior Mazurskich.",
      },
      {
        title: "Kokpit i pokład",
        text: "Jedno koło sterowe pośrodku kokpitu: sternik siedzi centralnie i dobrze widzi zawietrzną burtę. Dziób z szerokim reliefem kadłuba wypełnionym wstawkami z poliwęglanu.",
      },
      {
        title: "Wnętrze",
        text: "Przestronne i jasne: trzy kabiny z pojemnymi szafkami i schowkami pod materacami, kambuz z dwupalnikową kuchenką gazową i licznymi szafkami oraz kingston ze zlewem i miejscem na toaletę chemiczną. Mimo mniejszych wymiarów niż Antila 33 zachowuje dużo przestrzeni mieszkalnej.",
      },
    ],
    features: ["lodówka", "ogrzewanie", "kuchenka 2-palnikowa", "kingston (WC chemiczne)", "3 zamykane kabiny", "ster strumieniowy", "silnik stacjonarny"],
  },
];

/** Nazwa egzemplarza w panelu: kolejne litery (decyzja Macieja 14.12.2026), np. „Antila 27 A”. */
export const unitName = (t: Pick<FleetType, "shortName">, i: number) => `${t.shortName} ${String.fromCharCode(65 + i)}`;
