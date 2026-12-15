// SPDX-License-Identifier: Apache-2.0
// The negotiation concerns a new frontier agreement. No answer establishes
// what happened to the earlier squad, Petrel or a city contract.
export const CHARTER = [
  {
    id: 'cs10', chapter: 4, kind: 'inspection', system: 'veil', reward: 335,
    title: 'The Other Seat',
    targets: ['Vault visitor roll', 'Visitor pouch'],
    brief: 'Vault offers a hearing above Ione. Its visitor roll shows another delegate already in your seat. Collect the admission record before anyone speaks for you.',
    objective: 'Inspect the roll, take the sealed objection and return it to the orbital desk.',
    radio: [
      'Orla · There are two authorisations against your seat. Did you send a proxy?',
      'Mina · One for the ship. One for whoever got out of it. Look familiar?'
    ],
    evidence: {
      title: 'Proxy slip', origin: 'Vault Array visitor roll',
      claim: 'The slip names a district called Apex Consolidated and cites a shareholder register. The desk matched it to a ship number.',
      interpretations: ['A shared template could explain the citation.', 'Someone could be testing a borrowed claim. A district name conveys no title to this station.']
    },
    debrief: 'The desk sets both passes aside. Carry the objection to the competing dispatchers at Spindle. Keep your own seat open.'
  },
  {
    id: 'cs11', chapter: 4, kind: 'negotiation', system: 'lyra', reward: 355,
    title: 'A Price on Silence',
    targets: ['Pilots’ exchange', 'Insurer relay'],
    brief: 'Open Keel wants a right to see disputed rates. Kiln & Spur offers cover for crews who keep them private. Both want your objection attached.',
    objective: 'Relay the same objection to both desks and extract their counteroffers.',
    radio: [
      'Tov · If we knew what they paid the last crew, we could afford to turn a job down.',
      'Hale · Publish a private rate and the next desperate crew will take half of it.'
    ],
    evidence: {
      title: 'Two quotations', origin: 'Spindle relay exchange',
      claim: 'Both bids quote a bulk purchase clause also attributed to an unsigned offer on Petrel’s channel.',
      interpretations: ['A common commercial form could travel far.', 'A buyer might have circulated terms. A repeated clause cannot identify the sender or prove a sale.']
    },
    debrief: 'Orla offers a third route through a public counter. Reach has stopped accepting the inquiry’s passage seals while the terms compete.'
  },
  {
    id: 'cs12', chapter: 4, kind: 'blockade', system: 'reach', reward: 430,
    title: 'No Flag Required',
    targets: ['Toll pickets', 'Duty recorder'],
    brief: 'Pickets are turning back custodians of D41 on a disputed order. Independent traders still need the channel. Bring the duty record to Sawtooth.',
    objective: 'Intercept both pickets or inspect their signal in Peaceful. Recover the duty recorder and return.',
    radio: [
      'Orla · That order carries a Dominion identifier.',
      'Tov · Half my old forms say Union. It takes more than a heading to make me an officer.'
    ],
    evidence: {
      title: 'Duty order', origin: 'Cinder picket recorder',
      claim: 'A Dominion identifier and a Union routing stamp appear on the same stop order. The issuing line is blank.',
      interpretations: ['The order may have changed hands.', 'A relayed identifier can outlive its issuer. Neither faction has admitted authorship.']
    },
    debrief: 'Sawtooth will recognise one access arrangement for the inquiry. You can stay independent under any of the three.',
    disruption: 'An unsigned stop order interrupts carriage of the D41 case between yard and fleet.',
    choices: [
      {faction:'mutual', label:'Keep an open channel', summary:'Independent pilots volunteer for watch duty. Small crews can enter freely and must cover their own delays.', access:'Neutral lane under rotating watch'},
      {faction:'office', label:'Request a public writ', summary:'The office holds a hearing for every refusal. Operators must identify their clients to the examiner.', access:'Passage under a published writ'},
      {faction:'bond', label:'Take the guarantee', summary:'Kiln & Spur extends group cover to the inquiry at its own expense. Its dispatchers pick the order of passage.', access:'Guaranteed passage by private list'}
    ]
  },
  {
    id: 'cs13', chapter: 5, kind: 'convoy', system: 'reach', reward: 470,
    title: 'Room for One More',
    targets: ['Longhaul Wake', 'Carrier corridor'],
    brief: 'A new convoy is bringing witnesses to the carrier Dawn Ark. Longhaul Wake is last in line. Her captain has given the spare berth to a clerk.',
    objective: 'Stay with Wake until the convoy clears the corridor. Recover with the passenger list. Wing support is optional.',
    radio: [
      'Wake · Carrier launch, keep a lane clear. Our last passenger has a box on her knees.',
      'Mina · It’s the box of refused jobs. The office told me to throw it out.'
    ],
    evidence: {
      title: 'Wake passenger roll', origin: 'Dawn Ark approach watch',
      claim: 'Wake records Mina as a passenger with a case of refused orders. A tender asks for the case as recoverable freight.',
      interpretations: ['The tender could count the box as freight.', 'Its author may still be counting the checker. Ask which mass the tender quotes.']
    },
    debrief: 'A Shrike has taken station across the transfer path. Get its engineering record before the tender can enforce the claim.'
  },
  {
    id: 'cs14', chapter: 5, kind: 'subsystem', system: 'reach', reward: 530,
    title: 'Against the Current',
    targets: ['Shrike drive', 'Engine recorder'],
    brief: 'The corvette’s orders quote a recovery mass. Its drive computer holds the unrounded figure. Flight control needs that number before committing tugs.',
    objective: 'Disable the drive or examine its telemetry in Peaceful. Watch the exposed shield sector. Collect the engine recorder and extract.',
    radio: [
      'Wake · They sent a corvette to fetch a box?',
      'Orla · Read me the scale setting. Did they weigh the contents or the whole tender?'
    ],
    evidence: {
      title: 'Drive estimate', origin: 'Shrike engineering recorder',
      claim: 'The drive allowance exceeds the mass of the paper case. It includes a standard occupied shuttle.',
      interpretations: ['A towing calculation may assume the heaviest load.', 'The order may also contemplate taking passengers. No consent appears on this estimate.']
    },
    debrief: 'The calculation came from an older wreck still carrying a copy of the tender rules. Trace the tag and retrieve the case.'
  },
  {
    id: 'cs15', chapter: 5, kind: 'wreck', system: 'reach', reward: 475,
    title: 'Property of the Bearer',
    targets: ['Tow beacon', 'Tender wreck'],
    brief: 'An abandoned tender still broadcasts the hull number of its last tow. Inside is a register of what the fleet was authorised to retrieve.',
    objective: 'Locate the tow beacon, lift the register from the wreck and return through recovery.',
    radio: [
      'Hale · If my office issued an order to recover a person, I want the page.',
      'Mina · And if somebody else put your name on it?'
    ],
    evidence: {
      title: 'Tender register', origin: 'Abandoned tow tender',
      claim: 'The recovery order covers the bearer of the document. A folded appendix gives the bearer a right to refuse.',
      interpretations: ['The appendix could constrain an otherwise broad order.', 'A separate signature might be necessary to invoke it. The recovered copy lacks that page.']
    },
    debrief: 'Decide where the appendix stays while the fleet stands down. The original wreck record remains in your archive.',
    disruption: 'The fleet suspends disputed recovery warrants until someone accepts custody of the refusal clause.',
    choices: [
      {faction:'mutual', label:'Give crews a copy', summary:'Crews can quote the clause at once. A challenge will depend on a privately held copy.', access:'Crew-held refusal papers'},
      {faction:'office', label:'Enter it as an exhibit', summary:'The examiner preserves the chain of custody. Challengers must wait for a certified extract.', access:'Public registry of objections'},
      {faction:'bond', label:'Bind the underwriter', summary:'Kiln & Spur agrees to honour refusals on its own orders. Competitors inherit no such duty.', access:'Refusal cover on insured warrants'}
    ]
  },
  {
    id: 'cs16', chapter: 6, kind: 'relay', system: 'reach', reward: 390,
    title: 'A Place for the Cross',
    targets: ['Breakwater reference', 'Cancellation mirror'],
    brief: 'The last packet of rejected orders refers to a Breakwater debt ledger. Trace the reference to the place where the second book accepts a cancellation.',
    objective: 'Synchronise the reference, scan the mirror and return with the filing rule.',
    radio: [
      'Orla · The old ledger is a citation. All we can inspect is the rule our desk copied.',
      'Mina · Find me a place where a person can say no in their own writing.'
    ],
    evidence: {
      title: 'Filing rule', origin: 'Sawtooth cancellation mirror',
      claim: 'A correction needs the mark of a party to the order. The form lists the cargo owner and the bearer in a single box.',
      interpretations: ['A checker might be able to refuse directly.', 'A dispatcher could read the same box as requiring the owner’s consent.']
    },
    debrief: 'Mina volunteers a fresh refusal in her own name. Take a clean form to the return desk.'
  },
  {
    id: 'cs17', chapter: 6, kind: 'witness', system: 'reach', reward: 415,
    title: 'Blue Ink',
    targets: ['Witness pouch', 'Return desk'],
    brief: 'The form carries no marks except Mina’s. Take her sealed statement through the return channel and ask for a receipt in the name of the person who sent it.',
    objective: 'Collect the witness pouch, synchronise the receiving copy and land with the stamped reply.',
    radio: [
      'Mina · I’m wearing gloves today. They can have my handwriting.',
      'Hale · A receipt proves we heard her. Whether it stops the order is what we came to settle.'
    ],
    evidence: {
      title: 'Mina’s refusal', origin: 'Signed return to the hearing desk',
      claim: 'The desk acknowledges Mina as sender. The recovery request remains open on its other screen.',
      interpretations: ['Receipt and cancellation may be separate steps.', 'The booking may still answer only to a privileged counterparty.']
    },
    debrief: 'One flight remains. Bring the two entries together and deliver a mandate for the crews who sign this agreement.'
  },
  {
    id: 'cs18', chapter: 6, kind: 'ledger', system: 'reach', reward: 600,
    title: 'The Last Ledger',
    targets: ['Custody beacon', 'Claims reader', 'Mandate relay'],
    brief: 'The hearing will compare the refusal with the freight copy and the fleet order. Each party brings the authority you gave it along the way.',
    objective: 'Obtain the custody seal, scan the disputed claim and relay the paired records. Extract before voting.',
    radio: [
      'Tov · The crews have their chairs turned towards the speaker.',
      'Orla · I have a place for the objection, a place for the reply and one last space for your decision.'
    ],
    evidence: {
      title: 'Paired receipts', origin: 'Three-party hearing at Sawtooth',
      claim: 'The receiving desk can keep a cargo lien while registering a personal refusal. All three parties acknowledge the demonstration.',
      interpretations: ['Crews could maintain this separation themselves.', 'An examiner or a guarantor could also enforce it. The demonstration grants no universal authority.']
    },
    debrief: 'Give one party a double mandate. Earlier decisions and trusted relationships still count. The result binds this agreement alone.',
    disruption: 'The hearing closes the temporary orders and assigns continuing custody under the signed agreement.',
    choices: [
      {faction:'mutual', label:'Back crew sovereignty', summary:'Give 20 votes to the crews. Each counterfoil becomes a local responsibility.', access:'Propose an independent compact'},
      {faction:'office', label:'Back common procedure', summary:'Give 20 votes to public arbitration. Participants accept its filing rules.', access:'Propose a joint tribunal'},
      {faction:'bond', label:'Back the guarantor', summary:'Give 20 votes to private cover. The insurer will set the price of a disputed order.', access:'Propose a commercial settlement'}
    ]
  }
];
