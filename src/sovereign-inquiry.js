// SPDX-License-Identifier: Apache-2.0
// The custody history starts with the pilot's new document. Earlier episodes
// are cited by witnesses without selecting a result for either game.
export const INQUIRY = [
  {
    id: 'cs01', chapter: 1, kind: 'courier', system: 'reach', surface: true, reward: 180,
    title: 'Receipt for a Hand',
    targets: ['Shift office', 'Dispatch cage'],
    brief: 'Just a packet of steel orders. Mina Teal has signed for eight seals. The receiver wants a second print from the same hand.',
    objective: 'Pick up the orders, deliver them to dispatch and bring back the signed tally.',
    radio: [
      'Mina · Mind the blue thumb in the corner. That means I counted the seals.',
      'Mina · Read the bottom line out loud. Did I just sign for myself?'
    ],
    evidence: {
      title: 'Blue tally D41', origin: 'Mina Teal, shift checker',
      claim: 'One copy lists Mina as checker. The other includes one hand in the lot pledged against a furnace booking.',
      interpretations: ['The clerk counted a worker as collateral.', 'A hand might describe the mark used to sign. Check how the receiver priced it.']
    },
    debrief: 'Dispatch asks for your ship number. An old filing tag points up to Sawtooth Yards.'
  },
  {
    id: 'cs02', chapter: 1, kind: 'survey', system: 'reach', reward: 210,
    title: 'The Empty Box',
    targets: ['Release index', 'Registry mirror'],
    brief: 'A freight dispute filed under Finch records a crew as both leased and free. Passage examiner Orla Iss asks you to compare D41 with two orbital copies.',
    objective: 'Scan both records above Cinder and land with the column headings intact.',
    radio: [
      'Orla · The clerk who drew the boxes may know more than the clerk who filled them.',
      'Orla · One blank field and one forwarding mark. Keep both.'
    ],
    evidence: {
      title: 'Helix comparison', origin: 'Sawtooth registry mirror',
      claim: 'A Helix copy cites Blackglass Foundry’s release format. It lacks a cancellation field. A second register refers to Meridian Spire.',
      interpretations: ['Finch described a redirection to another book.', 'A truncated copy could also lose a column. Neither citation identifies the owner.']
    },
    debrief: 'D41 quotes the same field number. The index names a missing archive whose beacon is still ticking.'
  },
  {
    id: 'cs03', chapter: 1, kind: 'salvage', system: 'reach', reward: 290,
    title: 'Carbon Paper',
    targets: ['Drifting folio', 'Delivery locker'],
    brief: 'Recover the missing archive under seal. Three desks want a reading copy. Only this new copy is yours to disclose.',
    objective: 'Retrieve the folio, deliver it to the locker and extract with its matching counterfoil.',
    radio: [
      'Hale · Kiln & Spur can underwrite a disputed load. We cannot insure a rumour.',
      'Mina · That scratch through my name is black. I used blue when I signed.'
    ],
    evidence: {
      title: 'Counterfoil D41', origin: 'Detached archive locker',
      claim: 'A carbon strip links Mina’s print to furnace booking 28. A later mark directs cancellations to a second book.',
      interpretations: ['The correction may release a crew.', 'It might simply transfer a claim. Two inks cannot tell us who used either pen.']
    },
    debrief: 'The desk accepts the sealed original. The older Finch file stays closed whatever you do with D41.',
    disruption: 'Sawtooth holds new D41 tenders until a steward can read the counterfoil.',
    choices: [
      {faction:'mutual', label:'Publish a masked copy', summary:'Open Keel circulates the rates. Crews can contest identical bills, but the shift numbers may give a witness away.', access:'Member inspection of masked rates'},
      {faction:'office', label:'Lodge it under seal', summary:'The Passage Office can compel a comparison. The crew must petition for every page.', access:'Examiner access by petition'},
      {faction:'bond', label:'License the copy', summary:'Kiln & Spur takes the risk of a bad claim. Its rivals lose access to the figures.', access:'Exclusive insurer inspection'}
    ]
  },
  {
    id: 'cs04', chapter: 2, kind: 'prospect', system: 'reach', surface: true, reward: 225,
    title: 'Empty Wagons',
    targets: ['Red seam', 'Loader scale'],
    brief: 'The furnace desk blames thin ore. Open Keel’s haulers report full wagons turned away after a second claim on booking 28.',
    objective: 'Survey the surface seam and its loader. Return the readings. A personal mining rig is optional.',
    radio: [
      'Mina · You can look down a hole from orbit. I want to know how much came back up.',
      'Tov · The scale can count a full wagon. It cannot tell you whose.'
    ],
    evidence: {
      title: 'Shift survey', origin: 'Cinder surface loader',
      claim: 'The reserve map estimates ground still to cut. The intake ticket shows a refused load against booking 28.',
      interpretations: ['A furnace can run short even with ore in the ground.', 'A refusal may reflect quality checks. The scale records no grade.']
    },
    debrief: 'A second class of feed enters by the high yard. Find its tally in the belt.'
  },
  {
    id: 'cs05', chapter: 2, kind: 'extraction', system: 'reach', reward: 260,
    title: 'Two Lots In',
    targets: ['Belt cutter', 'Sample cradle'],
    brief: 'Follow an asteroid cutter’s extraction record back to the cradle. The yard quotes the same furnace slot for belt and surface orders.',
    objective: 'Read both ends of the sample run and return the assay. You can also work the belt independently.',
    radio: [
      'Tov · Two lots of iron make one of vacuum steel. Count lots, pilot. Leave the price to me.',
      'Hale · A slot sold twice can still hold one charge.'
    ],
    evidence: {
      title: 'Belt assay', origin: 'Cutter sample cradle',
      claim: 'Booking 28 appears against both sources. The cutter marks its sample for assay only.',
      interpretations: ['The two sources might share a single charge.', 'The figure could be a competing bid. An assay alone reserves no ore.']
    },
    debrief: 'The seal appears again on a manufacturing return from the tug Sinter. Bring the tug to the scale.'
  },
  {
    id: 'cs06', chapter: 2, kind: 'industry', system: 'reach', reward: 350,
    title: 'The Eighth Heat',
    targets: ['Kiln tug Sinter', 'No. 8 weighbridge'],
    brief: 'Sinter carries the works docket. Compare it with the freight tender before the refinery desk reopens the contested booking.',
    objective: 'Cover the tug through the weighbridge and land with its processing docket. Separate refinery jobs keep their own inputs.',
    radio: [
      'Tov · Sinter here. I can give you a weigh ticket or a clean paint job. Pick one.',
      'Mina · We promised the same shift twice. Now the desk has stopped calling our names.'
    ],
    evidence: {
      title: 'Furnace docket', origin: 'Sinter, No. 8 weighbridge',
      claim: 'Two parties requested exclusive use of a single heat. The desk froze booking 28 rather than accept either charge.',
      interpretations: ['A freeze explains a local queue without changing the reserves.', 'A rival might profit from a delay. The weigh ticket shows no beneficiary.']
    },
    debrief: 'A carrier bound through Lyra stopped reporting after quoting D41. Set the loading rule for this case before following the carrier.',
    disruption: 'The two exclusive bids leave one disputed heat unavailable to small haulers.',
    choices: [
      {faction:'mutual', label:'Rotate the berth', summary:'The cooperative takes short turns for small loads. Changeovers cut the time left for production.', access:'Rotating slots for small operators'},
      {faction:'office', label:'Inspect the queue', summary:'An examiner calls loads in receipt order. Late emergency requests go to the back.', access:'Inspected queue by filing order'},
      {faction:'bond', label:'Pool insured loads', summary:'The insurer groups compatible lots and guarantees the booking. Uninsured crews need a sponsor.', access:'Combined insured lots'}
    ]
  },
  {
    id: 'cs07', chapter: 3, kind: 'distress', system: 'lyra', reward: 330,
    title: 'Four Knocks',
    targets: ['Broken hail', 'Tender clock'],
    brief: 'A convoy fell silent between position reports on the Reach–Lyra lane. Four bursts of distress now repeat above Rime.',
    objective: 'Trace the hail against the tender clock and bring both readings to Spindle Refinery.',
    radio: [
      'Tov · Listen after the voice cuts out. Hear the spoon hitting the mug?',
      'Orla · Same knock, same pause. Four transmissions can mean one recording.'
    ],
    evidence: {
      title: 'Distress clock', origin: 'Rime tender relay',
      claim: 'The four packets carry a single time mark. A departure booking precedes a missed position report.',
      interpretations: ['The receiver may be hearing a relay.', 'A pilot might have set a loop. Silence alone proves neither loss nor delivery.']
    },
    debrief: 'The trace points to a loose recorder outside the refinery arc. Retrieve it before filing a loss report.'
  },
  {
    id: 'cs08', chapter: 3, kind: 'recovery', system: 'lyra', reward: 340,
    title: 'Dry Goods',
    targets: ['Loose recorder', 'Freight reader'],
    brief: 'The receiving ledger marks a consignment clear. Recover the detached recorder and compare the waybill against physical custody.',
    objective: 'Recover the recorder, read it at the freight terminal and land with a copy.',
    radio: [
      'Hale · Clear can mean we released payment. It can also mean we cleared the lane.',
      'Orla · On this reader it means the operator closed the window.'
    ],
    evidence: {
      title: 'Waybill fragment', origin: 'Spindle freight terminal',
      claim: 'The receiver closed the entry before the recorder logged separation from its rack. A pilot requested a tow under the name Bannock.',
      interpretations: ['A case can close with cargo outside.', 'The clocks may disagree. Check whether anyone answers to that name.']
    },
    debrief: 'Bannock has a rendezvous at Vault Array. Take a regular ship through the light aperture to Veil.'
  },
  {
    id: 'cs09', chapter: 3, kind: 'escort', system: 'veil', reward: 400,
    title: 'Bring a Light',
    targets: ['Longhaul Bannock', 'Vault light'],
    brief: 'Cover the surviving Longhaul through the approach to Vault Array. Keep the sighting separate from the freight claim.',
    objective: 'Escort Bannock to the Vault light. Return to the array with the watch record.',
    radio: [
      'Bannock · Turn your light up. There used to be two of us on this side.',
      'Bannock · You can put my hull down as seen. Leave the other line open.'
    ],
    evidence: {
      title: 'Vault watch', origin: 'Vault Array rendezvous',
      claim: 'A Longhaul answering to Bannock reached the rendezvous. A second hull appears on the departure list only.',
      interpretations: ['One sighting narrows the search.', 'A second booking could be a substitution. Its missing report cannot confirm destruction.']
    },
    debrief: 'Choose which record enters the inquiry. The custodians at Vault Array will act on that account.',
    disruption: 'Vault suspends joint claims on the silent convoy while the second hull remains unverified.',
    choices: [
      {faction:'mutual', label:'Take crew testimony', summary:'Name Bannock as a live contact and ask crews to search. Its pilot becomes a public witness.', access:'Open search using witness calls'},
      {faction:'office', label:'File an open inquiry', summary:'Seal the conflicting times for independent inspection. Families get no public account yet.', access:'Closed comparison of timestamps'},
      {faction:'bond', label:'Separate the claims', summary:'Release the sighted hull from the joint case. A separate claim for its missing partner will need fresh evidence.', access:'Individual hull review'}
    ]
  }
];
