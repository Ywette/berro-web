import type { Localized } from "@/lib/i18n/locale";

// DRAFT privacy policy text. Have it reviewed (ideally by a lawyer or data protection
// specialist) before relying on it. Retention periods in particular are assumptions.

export const PRIVACY_POLICY_UPDATED = "2026-12-07";

type PolicySection = { heading: string; paragraphs: string[] };

type PrivacyPolicy = {
  title: string;
  updatedLabel: string;
  intro: string;
  sections: PolicySection[];
};

const controller = "BERRO SIA, reģ. Nr. 40103189165, Krastupes iela 8-18, Ādaži, Ādažu novads, LV-2164, berro@berro.lv, +371 2640 6179";

export const privacyPolicy: Localized<PrivacyPolicy> = {
  lv: {
    title: "Privātuma politika",
    updatedLabel: "Pēdējās izmaiņas",
    intro:
      "Šī politika skaidro, kā BERRO SIA (Berro Travel) apstrādā personas datus, kurus jūs sniedzat, pieprasot piedāvājumu vai sazinoties ar mums šajā vietnē. Datus apstrādājam saskaņā ar Vispārīgo datu aizsardzības regulu (ES) 2016/679 un Latvijas tiesību aktiem.",
    sections: [
      {
        heading: "Pārzinis",
        paragraphs: [controller],
      },
      {
        heading: "Kādus datus apstrādājam",
        paragraphs: [
          "Kontaktinformāciju: vārdu, uzņēmuma nosaukumu, e-pasta adresi un tālruņa numuru.",
          "Brauciena informāciju: maršrutu, adreses, datumus un laikus, pasažieru skaitu, transporta veidu, papildu piezīmes un augšupielādētos dokumentus, ja tādi ir.",
          "Informāciju par to, kā uzzinājāt par mums, ja to norādāt.",
        ],
      },
      {
        heading: "Kāpēc un uz kāda pamata",
        paragraphs: [
          "Lai sagatavotu un nosūtītu piedāvājumu, sazinātos ar jums un noslēgtu un izpildītu pārvadājuma līgumu (VDAR 6. panta 1. punkta b) apakšpunkts).",
          "Lai izpildītu grāmatvedības un citas juridiskas prasības (VDAR 6. panta 1. punkta c) apakšpunkts).",
          "Lai sūtītu jaunumus un īpašos piedāvājumus, ja esat devis(-usi) tam atsevišķu piekrišanu (VDAR 6. panta 1. punkta a) apakšpunkts). Piekrišanu varat jebkurā laikā atsaukt, rakstot uz berro@berro.lv vai izmantojot atteikšanās saiti vēstulē.",
          "Lai uzlabotu pakalpojumus un vietni, izmantojot apkopotu statistiku (leģitīmās intereses, VDAR 6. panta 1. punkta f) apakšpunkts).",
        ],
      },
      {
        heading: "Kas var piekļūt datiem",
        paragraphs: [
          "Datiem piekļūst tikai BERRO SIA darbinieki, kuriem tie nepieciešami pieprasījuma izskatīšanai, un mūsu pakalpojumu sniedzēji, kas datus apstrādā mūsu uzdevumā: vietnes mitināšana un apmeklējumu statistika (Vercel), datubāze (Supabase), e-pasta sūtīšana (Resend), adrešu meklēšana un maršrutu aprēķins (Google Maps) un, ja augšupielādējat dokumentu, tā satura nolasīšana (OpenAI).",
          "Daļa šo pakalpojumu sniedzēju var apstrādāt datus ārpus Eiropas Ekonomikas zonas. Šādos gadījumos tiek izmantoti VDAR paredzētie aizsardzības pasākumi, piemēram, Eiropas Komisijas standarta līguma klauzulas.",
          "Datus nepārdodam un neizmantojam reklāmai.",
        ],
      },
      {
        heading: "Cik ilgi glabājam datus",
        paragraphs: [
          "Pieprasījumus, kas nav noveduši pie līguma, glabājam ne ilgāk kā 2 gadus. Ja pakalpojums tiek sniegts, ar to saistītos datus un grāmatvedības dokumentus glabājam tik ilgi, cik to prasa Latvijas tiesību akti.",
        ],
      },
      {
        heading: "Jūsu tiesības",
        paragraphs: [
          "Jums ir tiesības piekļūt saviem datiem, tos labot, dzēst, ierobežot to apstrādi, iebilst pret apstrādi un saņemt datus pārnesamā formātā. Lai izmantotu šīs tiesības, rakstiet uz berro@berro.lv.",
          "Ja uzskatāt, ka jūsu dati tiek apstrādāti nelikumīgi, varat iesniegt sūdzību Datu valsts inspekcijā (www.dvi.gov.lv).",
        ],
      },
      {
        heading: "Izmaiņas",
        paragraphs: [
          "Mēs varam atjaunināt šo politiku. Aktuālā versija vienmēr ir pieejama šajā lapā.",
        ],
      },
    ],
  },
  en: {
    title: "Privacy policy",
    updatedLabel: "Last updated",
    intro:
      "This policy explains how BERRO SIA (Berro Travel) processes the personal data you give us when you request a quote or contact us on this website. We process data in line with the General Data Protection Regulation (EU) 2016/679 and Latvian law.",
    sections: [
      {
        heading: "Data controller",
        paragraphs: [controller],
      },
      {
        heading: "What data we process",
        paragraphs: [
          "Contact details: name, company name, email address and phone number.",
          "Trip details: route, addresses, dates and times, number of passengers, type of vehicle, additional notes and any documents you upload.",
          "How you heard about us, if you tell us.",
        ],
      },
      {
        heading: "Why we process it and on what basis",
        paragraphs: [
          "To prepare and send you a quote, contact you, and conclude and perform a transport contract (GDPR Article 6(1)(b)).",
          "To meet accounting and other legal obligations (GDPR Article 6(1)(c)).",
          "To send newsletters and special offers, only if you have separately agreed to this (GDPR Article 6(1)(a)). You can withdraw consent at any time by writing to berro@berro.lv or using the unsubscribe link in the message.",
          "To improve our services and website using aggregated statistics (legitimate interests, GDPR Article 6(1)(f)).",
        ],
      },
      {
        heading: "Who can access the data",
        paragraphs: [
          "Only BERRO SIA staff who need the data to handle your request, and service providers who process it on our behalf: website hosting and visitor statistics (Vercel), database (Supabase), email delivery (Resend), address search and route calculation (Google Maps) and, if you upload a document, reading its contents (OpenAI).",
          "Some of these providers may process data outside the European Economic Area. Where they do, the safeguards required by the GDPR are used, such as the European Commission's standard contractual clauses.",
          "We do not sell your data or use it for advertising.",
        ],
      },
      {
        heading: "How long we keep data",
        paragraphs: [
          "Requests that do not lead to a contract are kept for no longer than 2 years. If we provide the service, the related data and accounting records are kept for as long as Latvian law requires.",
        ],
      },
      {
        heading: "Your rights",
        paragraphs: [
          "You have the right to access, correct and delete your data, to restrict or object to its processing, and to receive it in a portable format. To use these rights, write to berro@berro.lv.",
          "If you believe your data is being processed unlawfully, you can complain to the Latvian Data State Inspectorate (www.dvi.gov.lv).",
        ],
      },
      {
        heading: "Changes",
        paragraphs: ["We may update this policy. The current version is always available on this page."],
      },
    ],
  },
  ru: {
    title: "Политика конфиденциальности",
    updatedLabel: "Последнее обновление",
    intro:
      "Эта политика объясняет, как BERRO SIA (Berro Travel) обрабатывает персональные данные, которые вы предоставляете, запрашивая предложение или связываясь с нами на этом сайте. Мы обрабатываем данные в соответствии с Общим регламентом по защите данных (ЕС) 2016/679 и законодательством Латвии.",
    sections: [
      {
        heading: "Контролёр данных",
        paragraphs: [controller],
      },
      {
        heading: "Какие данные мы обрабатываем",
        paragraphs: [
          "Контактные данные: имя, название компании, адрес электронной почты и номер телефона.",
          "Данные о поездке: маршрут, адреса, даты и время, количество пассажиров, тип транспорта, дополнительные примечания и загруженные документы, если они есть.",
          "Откуда вы узнали о нас, если вы это указали.",
        ],
      },
      {
        heading: "Зачем и на каком основании",
        paragraphs: [
          "Чтобы подготовить и отправить предложение, связаться с вами, заключить и исполнить договор перевозки (статья 6(1)(b) GDPR).",
          "Чтобы выполнять требования бухгалтерского учёта и другие юридические обязанности (статья 6(1)(c) GDPR).",
          "Чтобы отправлять новости и специальные предложения, только если вы отдельно дали на это согласие (статья 6(1)(a) GDPR). Согласие можно отозвать в любое время, написав на berro@berro.lv или воспользовавшись ссылкой для отписки в письме.",
          "Чтобы улучшать услуги и сайт с помощью обобщённой статистики (законный интерес, статья 6(1)(f) GDPR).",
        ],
      },
      {
        heading: "Кто имеет доступ к данным",
        paragraphs: [
          "Только сотрудники BERRO SIA, которым данные нужны для рассмотрения запроса, и поставщики услуг, обрабатывающие их по нашему поручению: хостинг сайта и статистика посещений (Vercel), база данных (Supabase), отправка электронной почты (Resend), поиск адресов и расчёт маршрутов (Google Maps) и, если вы загружаете документ, чтение его содержимого (OpenAI).",
          "Некоторые из этих поставщиков могут обрабатывать данные за пределами Европейской экономической зоны. В таких случаях применяются предусмотренные GDPR меры защиты, например стандартные договорные условия Европейской комиссии.",
          "Мы не продаём ваши данные и не используем их для рекламы.",
        ],
      },
      {
        heading: "Как долго мы храним данные",
        paragraphs: [
          "Запросы, не приведшие к договору, хранятся не дольше 2 лет. Если услуга оказана, связанные с ней данные и бухгалтерские документы хранятся столько, сколько требует законодательство Латвии.",
        ],
      },
      {
        heading: "Ваши права",
        paragraphs: [
          "Вы имеете право получить доступ к своим данным, исправить или удалить их, ограничить их обработку или возразить против неё, а также получить данные в переносимом формате. Чтобы воспользоваться этими правами, напишите на berro@berro.lv.",
          "Если вы считаете, что ваши данные обрабатываются незаконно, вы можете подать жалобу в Государственную инспекцию данных Латвии (www.dvi.gov.lv).",
        ],
      },
      {
        heading: "Изменения",
        paragraphs: ["Мы можем обновлять эту политику. Актуальная версия всегда доступна на этой странице."],
      },
    ],
  },
  fr: {
    title: "Politique de confidentialité",
    updatedLabel: "Dernière mise à jour",
    intro:
      "Cette politique explique comment BERRO SIA (Berro Travel) traite les données personnelles que vous nous transmettez lorsque vous demandez un devis ou nous contactez sur ce site. Nous traitons les données conformément au Règlement général sur la protection des données (UE) 2016/679 et au droit letton.",
    sections: [
      {
        heading: "Responsable du traitement",
        paragraphs: [controller],
      },
      {
        heading: "Données traitées",
        paragraphs: [
          "Coordonnées : nom, nom de l'entreprise, adresse e-mail et numéro de téléphone.",
          "Détails du voyage : itinéraire, adresses, dates et heures, nombre de passagers, type de véhicule, remarques complémentaires et documents téléversés, le cas échéant.",
          "La manière dont vous nous avez connus, si vous l'indiquez.",
        ],
      },
      {
        heading: "Finalités et bases légales",
        paragraphs: [
          "Préparer et vous envoyer un devis, vous contacter, conclure et exécuter un contrat de transport (article 6(1)(b) du RGPD).",
          "Respecter nos obligations comptables et légales (article 6(1)(c) du RGPD).",
          "Vous envoyer des actualités et offres spéciales, uniquement si vous y avez consenti séparément (article 6(1)(a) du RGPD). Vous pouvez retirer votre consentement à tout moment en écrivant à berro@berro.lv ou via le lien de désinscription du message.",
          "Améliorer nos services et notre site à l'aide de statistiques agrégées (intérêt légitime, article 6(1)(f) du RGPD).",
        ],
      },
      {
        heading: "Qui a accès aux données",
        paragraphs: [
          "Seuls les employés de BERRO SIA qui en ont besoin pour traiter votre demande, ainsi que les prestataires qui les traitent pour notre compte : hébergement du site et statistiques de visite (Vercel), base de données (Supabase), envoi d'e-mails (Resend), recherche d'adresses et calcul d'itinéraires (Google Maps) et, si vous téléversez un document, lecture de son contenu (OpenAI).",
          "Certains de ces prestataires peuvent traiter des données hors de l'Espace économique européen. Dans ce cas, les garanties prévues par le RGPD sont appliquées, comme les clauses contractuelles types de la Commission européenne.",
          "Nous ne vendons pas vos données et ne les utilisons pas à des fins publicitaires.",
        ],
      },
      {
        heading: "Durée de conservation",
        paragraphs: [
          "Les demandes qui n'aboutissent pas à un contrat sont conservées au maximum 2 ans. Si le service est fourni, les données associées et les pièces comptables sont conservées aussi longtemps que l'exige le droit letton.",
        ],
      },
      {
        heading: "Vos droits",
        paragraphs: [
          "Vous pouvez accéder à vos données, les rectifier, les effacer, limiter leur traitement ou vous y opposer, et les recevoir dans un format portable. Pour exercer ces droits, écrivez à berro@berro.lv.",
          "Si vous estimez que vos données sont traitées de manière illicite, vous pouvez déposer une plainte auprès de l'Inspection nationale des données de Lettonie (www.dvi.gov.lv).",
        ],
      },
      {
        heading: "Modifications",
        paragraphs: ["Nous pouvons mettre à jour cette politique. La version en vigueur est toujours disponible sur cette page."],
      },
    ],
  },
};
