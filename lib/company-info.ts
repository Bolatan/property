// Local editorial snapshot of OiK's published service offerings and FAQs.
// Review these descriptions when the company's policies or offerings change.
export const COMPANY_SERVICES = [
  {
    id: 'land-acquisition',
    title: 'Verified Land Acquisition & Sales',
    description: 'Find residential, commercial and agricultural land in established and emerging locations across Nigeria. OiK assists with title and survey documentation, bulk purchases for developers and institutional investors, and land banking for longer-term ownership.',
    href: '/properties',
    action: 'Explore properties',
  },
  {
    id: 'property-development',
    title: 'Strategic Property Development',
    description: 'From planning to delivery, OiK works with architects, construction partners, landowners and investors to develop residential estates and commercial projects. Joint ventures can combine land, funding and expertise to deliver well-planned developments.',
    href: '/#contact',
    action: 'Discuss a development',
  },
  {
    id: 'investment-advisory',
    title: 'Investment Advisory & Wealth Management',
    description: 'Get tailored guidance on real estate portfolios, land banking, agricultural investment and property resale. OiK helps clients assess markets, opportunities and risks, and supports the resale process through its property network.',
    href: '/#contact',
    action: 'Request investment advice',
  },
  {
    id: 'home-ownership',
    title: 'Flexible Home Ownership Solutions',
    description: 'Explore completed homes and off-plan properties, including options for different budgets. Depending on the project, instalment arrangements may run from 3 to 24 months, and selected schemes offer rent-to-own or access to partner mortgage providers.',
    href: '/properties?category=house',
    action: 'Browse homes',
  },
  {
    id: 'agricultural-investment',
    title: 'Agricultural Land Investment',
    description: 'Access farmland suited to cultivation, livestock and agro-processing. OiK assists with documentation and agricultural investment guidance for clients considering active farming or holding land over the longer term.',
    href: '/oil-palm-investment',
    action: 'Explore agricultural investment',
  },
  {
    id: 'academy-network',
    title: 'OiK Academy & Professional Network',
    description: 'Build practical real estate skills through training in investment, legal processes and property marketing. OiK also supports a realtor network with listings, marketing resources and commission opportunities, alongside property promotion for landowners and developers.',
    href: '/#contact',
    action: 'Enquire about the academy',
  },
] as const;

export const COMPANY_FAQ_GROUPS = [
  {
    id: 'buying-safely',
    title: 'Buying Safely',
    questions: [
      {
        id: 'genuine-property',
        question: 'How can I confirm that a property is genuine?',
        answer: 'OiK checks property records with the relevant government registries and makes site inspections, survey plans and title documents available for review. Buyers should also independently verify the title and documentation before committing.',
      },
      {
        id: 'acquisition-disputes',
        question: 'What if the land is under government acquisition or involved in a dispute?',
        answer: 'OiK’s stated policy is not to sell land affected by disputes or government acquisition. Its legal team checks the title, acquisition status and any encumbrances. Ask for the relevant documentation and obtain independent legal advice before purchase.',
      },
      {
        id: 'site-inspection',
        question: 'Can I inspect a property before making payment?',
        answer: 'Yes. Contact OiK to arrange a free site inspection, see the actual location and discuss any questions about the property.',
      },
      {
        id: 'purchase-documents',
        question: 'Which documents will I receive after payment?',
        answer: 'Depending on the property and transaction, documentation includes a receipt, sale agreement or deed, survey plan and allocation letter. Where a Certificate of Occupancy applies, the relevant title transfer documentation is provided according to the transaction terms.',
      },
      {
        id: 'company-trust',
        question: 'How can I verify OiK Investment Limited?',
        answer: 'OiK Investment Limited states that it is registered with the Corporate Affairs Commission under RC 1834882 and operates from a physical office. You can visit the office, request company documentation and independently check the registration.',
      },
    ],
  },
  {
    id: 'paying-flexibly',
    title: 'Paying Flexibly',
    questions: [
      {
        id: 'instalment-payment',
        question: 'Can I buy a property if I cannot pay the full amount at once?',
        answer: 'OiK offers instalment arrangements, typically over 3 to 12 months, with longer periods available on some projects. Interest, fees and schedules depend on the property and the agreed payment plan.',
      },
      {
        id: 'refunds',
        question: 'What happens if I change my mind after making a payment?',
        answer: 'A refund may be available before allocation, subject to the agreed purchase terms and applicable administrative charges. Review the written cancellation and refund conditions with OiK before paying.',
      },
      {
        id: 'mortgage-rent-to-own',
        question: 'Are mortgage or rent-to-own options available?',
        answer: 'Selected projects offer rent-to-own arrangements or financing through partner mortgage banks and cooperatives. Availability and eligibility vary by project and financing provider.',
      },
    ],
  },
  {
    id: 'investment-value',
    title: 'Investment Value',
    questions: [
      {
        id: 'property-appreciation',
        question: 'Is my property likely to appreciate after I purchase it?',
        answer: 'OiK selects locations with potential for growth. Property values can rise over time, and past clients have experienced appreciation, but future returns are not guaranteed and depend on market conditions, infrastructure and other factors.',
      },
      {
        id: 'land-banking',
        question: 'Can I purchase land and develop it at a later date?',
        answer: 'Yes, land banking lets investors hold a property for future development or resale, subject to the agreed title and estate terms. Certain estates also offer security arrangements; ask OiK about any development deadlines, fees and applicable obligations.',
      },
    ],
  },
] as const;
