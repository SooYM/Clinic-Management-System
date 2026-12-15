import { PageTitle, Panel, useModules, useRole } from '../components';
import { startTour, tourNames } from '../GuidedTour';
import { WorkspaceSections, WorkspaceSection } from '../WorkspaceSections';
const topics = [
  {
    title: 'Start a clinic shift',
    steps: [
      'Sign in with your staff account and choose the correct branch in the sidebar.',
      'Numeric record IDs identify tenants, branches, patients, staff, rooms, consultations, stock, and invoices. Clinical document and queue references remain easy to recognise alongside record IDs.',
      'Use the modules visible in your sidebar. Your administrator controls role access.',
      'Administrators maintain billing categories, lab panels, specimen types, units and referral destinations in Catalog choices. Edit or archive choices for future forms; recorded document details stay preserved.',
      'Administrators use Edit item in Dispensary to correct drug names, prices and reorder levels, or archive and reactivate items. Archived medicines stay in historical prescriptions but disappear from new medicine choices. Category, ingredient and unit cannot change after stock or prescribing history.',
      'Use Account security to change your password. New passwords need at least 14 characters.',
    ],
  },
  {
    title: 'Register or update a patient',
    module: 'patients',
    steps: [
      'Open Patients and search before registering, to avoid duplicate records.',
      'Enter first and last names, then choose Malaysian or non-Malaysian.',
      'For Malaysian patients, enter all 12 IC digits. The IC is formatted automatically; date of birth and gender are derived from it. Confirm the birth century if needed.',
      'For non-Malaysian patients, choose country, enter passport number and record date of birth and gender manually.',
      'Record address, phone, allergies, chronic conditions, and notification consent. Choose Phone country code before entering the number; Malaysia is the default. Other country accepts a full international number. For Malaysian five-digit postcodes, review the suggested city and state. Choose a locality when several match; unknown postcodes and non-Malaysian addresses use manual city and state. Use Open profile and Edit details for later changes.',
      'Clinical staff can open the patient’s encounter history and load older consultations.',
    ],
  },
  {
    title: 'Book an appointment',
    module: 'appointments',
    steps: [
      'Open Appointments and select Book appointment. Search by patient name, identity number, or phone.',
      'Choose a registered GP and start and end times. Choose the room later when calling the patient.',
      'Save the appointment. GP time conflicts are rejected. On its date, due patients appear in Clinic overview for confirmed check-in and then wait to be called.',
      'If no GP is available, ask the administrator to create an active GP account with registration number in this branch.',
    ],
  },
  {
    title: 'Manage arrivals and rooms',
    module: 'queue',
    steps: [
      'Use Clinic overview to check in a registered patient and set normal or urgent priority.',
      'For QR arrivals, open Online registrations awaiting reception. Check the IC or passport, explicitly link an existing profile when shown, and confirm arrival to activate the same reserved ticket. A pending QR ticket is not ready to be called.',
      'A checked-in patient is waiting for a doctor. Choose Call to room beside that patient, select an available room and doctor, then confirm the call.',
      'Start consultation, send to dispensary or payment, then complete the visit.',
      'Use Skip, Undo skip, or Undo call to correct a waiting-room action.',
      'The waiting-room display shows ticket numbers and room names only. Enable the chime after opening the display. Queue estimates are approximate.',
    ],
  },
  {
    title: 'Record a GP consultation',
    module: 'clinical',
    steps: [
      'Open Clinical workspace → Assigned patients to start or resume an assigned visit. You can also choose a patient manually and use Patient history or New consultation. Save before record tools unlock.',
      'Use Add prescription for each extra medicine. Each row has its own quantity, times per day, meal timing, dosage instructions and supply days. Remove an unsaved row when needed. Recorded allergies are checked before saving.',
      'Save as draft while charting; sign when complete. Signing reserves every prescribed medicine and sends the linked active visit to dispensary. Insufficient stock prevents signing and queue handoff together. Signed notes are permanent.',
      'Enter blood pressure as SYS/DIA with systolic above diastolic. An unusual monitor-range warning asks you to verify the reading but does not block recording clinical extremes.',
      'Issue medical certificates, referrals, or lab orders from the encounter. Medical certificates can hide diagnosis from employers.',
      'Only the attending GP can issue documents from a signed consultation. New MC leave dates default to today before 5 pm Malaysia time, or tomorrow from 5 pm; review and change the date when needed.',
      'Issuance opens a readable letter preview. Preview saved documents from history; Download PDF is a separate action in the MySQL application. Demo previews are unsigned samples with no verified PDF. Revoke incorrect documents with an audited reason.',
    ],
  },
  {
    title: 'Stock catalogue → Receive stock and dispense',
    module: 'inventory',
    steps: [
      'Open Dispensary. Add medicines, consumables or retail products such as lab coats, then receive stock using batch number, expiry date, and quantity. Supplies and retail items may have no expiry. Search the catalog or filter its category.',
      'Available quantity excludes prescription reservations. Unexpired stock is eligible physical stock; Reserved is held for signed prescriptions. Dispensing deducts physical quantities once.',
      'Use supplies and retail stock records physical usage or issue with quantity and reason. Medicines cannot use this shortcut; they require prescription dispensing.',
      'Available stock excludes expired batches. Refresh the catalogue to see current amounts.',
      'Search the prescription list by patient or medicine, then select an eligible signed prescription to review patient, GP, allergies, and medicine instructions.',
      'Dispense uses first expiry, first out. Insufficient unexpired stock blocks the operation. Successful dispensing opens medicine labels and the print dialog; choose your printer and paper size.',
      'An empty prescription list means no undispensed signed prescriptions are available; a GP must sign the consultation first. Search Prescription history and activity for completed work. Clinic activity logs record prescribing, reservations and dispensing. The clinical Medication timeline combines prescription activity with Taken or Missed doses, patient-reported or staff-observed, without changing stock. GPs and nurses with clinical access can record doses on signed prescriptions.',
    ],
  },
  {
    title: 'Take payment and preview receipts',
    module: 'billing',
    steps: [
      'Open Billing & payments and create an itemised checkout for the patient and practitioner.',
      'Add cash, card or QR payment amounts. Full payment fills the invoice total; split amounts must equal the total exactly.',
      'Complete checkout, preview the receipt, then download PDF when needed.',
    ],
  },
  {
    title: 'Administer the clinic',
    module: 'admin',
    steps: [
      'Create branches and consultation rooms in Administration. Rename a room or archive it when no longer needed; a busy room cannot be changed.',
      'Create staff accounts in their branch. Choose GP for practitioners, or Cashier for payment staff. GPs require a registration number.',
      'Use Role module access to control navigation by role. Operational data remains branch scoped.',
      'Deactivate accounts when access is no longer needed and inspect the audit trail for recorded actions.',
    ],
  },
];
const roleStories = [
  {
    step: '1',
    role: 'Patient',
    stage: 'Register, wait, consult, collect & pay',
    story:
      'As a Patient, I want to register quickly by QR or at reception, track my ticket on the waiting-room TV, see my doctor, collect labelled medicines, and receive a clear receipt.',
    operations: [
      'Scan the branch Registration QR (/register) to submit personal details and receive a reserved ticket, or register directly at reception.',
      'Present IC/passport at the front desk so the receptionist verifies identity and activates the queue ticket.',
      'Watch the Waiting Room TV (/display) for ticket number and consultation room announcement.',
      'Attend consultation with the GP, then wait for Dispensary to hand over labelled medicines with dosage instructions.',
      'Pay consultation and medicine charges at the Cashier counter (Cash, Card, or QR) and collect the official receipt.',
    ],
    tour: 'queue',
  },
  {
    step: '2',
    role: 'Receptionist',
    stage: 'Check-in & Call to Room',
    story:
      'As a Receptionist, I want to handle QR arrivals, scheduled appointments, walk-in registration, and room calls from one combined front-desk flow so patients move smoothly to doctors.',
    operations: [
      'Open Today’s clinic -> Arrivals & check-in to approve pending QR self-registrations, confirm due appointments, or check in walk-ins.',
      'For first-time walk-ins, register in Patients and click Check in directly on the patient row or confirmation banner.',
      'Switch to Live queue & rooms, click Call to room beside the next waiting ticket, choose an available room and GP, and confirm.',
      'Use Skip, Undo skip, or Undo call if a patient misses their call.',
    ],
    tour: 'queue',
  },
  {
    step: '3',
    role: 'Doctor (GP)',
    stage: 'Consultation & e-Prescription',
    story:
      'As a Doctor, I want to open my assigned patient immediately, check allergies, record vitals/SOAP notes, prescribe medicines, and sign once so Dispensary receives the order automatically.',
    operations: [
      'Open Clinical workspace -> Assigned patients (or click Stage 3 on Today’s clinic) and select the called patient.',
      'Review the patient banner (allergies, history) and record blood pressure, vitals, and SOAP clinical notes.',
      'Add prescribed medicines with quantity, frequency, meal timing, and supply days; allergy and stock checks run before saving.',
      'Click Sign consultation to lock the record, reserve prescribed stock, and automatically route the visit to Dispensary (or Payment if no medicines).',
      'Issue Medical Certificates, referrals, or lab orders from the signed encounter when needed.',
    ],
    tour: 'clinical',
  },
  {
    step: '4',
    role: 'Dispensary',
    stage: 'Verify, Dispense & Print Labels',
    story:
      'As Dispensary staff, I want signed prescriptions to appear automatically with allergy alerts and FEFO stock deduction so I can safely dispense medicines and print labels before billing.',
    operations: [
      'Open Dispensary -> Dispense medicines (Stage 4); signed GP prescriptions appear automatically.',
      'Select the patient prescription, verify patient identity, GP instructions, and allergy alerts.',
      'Click Dispense medicines to deduct physical stock using First Expiry, First Out (FEFO) and open printable medicine labels.',
      'Visit automatically advances to Payment waiting; click Open patient checkout if assisting front desk.',
    ],
    tour: 'inventory',
  },
  {
    step: '5',
    role: 'Cashier',
    stage: 'Checkout, Payment & Receipt',
    story:
      'As a Cashier, I want completed consultations and dispensed medicines to pre-fill checkout automatically so I can collect payment accurately and close the visit with a verified receipt.',
    operations: [
      'Open Billing & payments -> Patient checkout (Stage 5); patients waiting for payment appear automatically.',
      'Select the patient and click Prepare checkout to populate consultation fees and dispensed medicine charges.',
      'Review itemised charges, enter Cash, Card, or QR payment amount (or split payment totalling the exact invoice), and confirm.',
      'Preview the receipt, download or print the PDF for the patient, and the queue ticket marks Completed.',
    ],
    tour: 'billing',
  },
];

export default function Guide() {
  const modules = useModules();
  const role = useRole();
  const available = Object.entries(tourNames).filter(
    ([id]) =>
      id === 'workflow' ||
      modules.includes(id) ||
      id === 'account' ||
      (id === 'admin' && role === 'ADMIN'),
  );
  return (
    <>
      <PageTitle
        title="User guide"
        action={
          <button type="button" onClick={() => startTour('workflow')}>
            Start circled flow guide
          </button>
        }
      />
      <WorkspaceSections label="User guide sections">
        <WorkspaceSection id="user-stories" label="5-Role user stories">
          <Panel
            title="End-to-end clinic flow: Registration -> Room -> Dispensary -> Payment"
            action={
              <button type="button" onClick={() => startTour('workflow')}>
                Circle functions on screen
              </button>
            }
          >
            <p className="form-help">
              Every patient visit follows five connected stages across five roles. Hand-offs happen
              automatically when each role completes their action.
            </p>
            <div className="user-story-grid">
              {roleStories.map((item) => {
                const canRun =
                  item.tour === 'queue'
                    ? modules.includes('queue')
                    : modules.includes(item.tour);
                return (
                  <article className="user-story-card" key={item.role}>
                    <header className="user-story-head">
                      <span className="story-step-badge">{item.step}</span>
                      <div>
                        <h3>{item.role}</h3>
                        <small>{item.stage}</small>
                      </div>
                      {canRun && (
                        <button
                          type="button"
                          className="secondary"
                          onClick={() => startTour(item.tour)}
                        >
                          Circle controls
                        </button>
                      )}
                    </header>
                    <p className="story-quote">{item.story}</p>
                    <ol className="story-steps">
                      {item.operations.map((op) => (
                        <li key={op}>{op}</li>
                      ))}
                    </ol>
                  </article>
                );
              })}
            </div>
          </Panel>
        </WorkspaceSection>
        <WorkspaceSection id="walkthroughs" label="Visual walkthroughs">
          <Panel title="User guide on the screen">
            <p className="form-help">
              Choose a walkthrough to circle the actual controls. Use Next, Back or Close; nothing
              is saved by the guide.
            </p>
            <div className="visual-guide-list">
              {available.map(([id, label]) => (
                <button className="secondary" key={id} onClick={() => startTour(id)}>
                  {label}
                  <span>User guide</span>
                </button>
              ))}
            </div>
          </Panel>
        </WorkspaceSection>
        <WorkspaceSection id="instructions" label="Written instructions">
          <Panel title="Using your clinic workspace">
            <p className="form-help">
              Choose a topic below. Staff permissions may limit the actions available to your
              account.
            </p>
            <div className="guide-topics">
              {topics
                .filter(
                  (topic) =>
                    !topic.module ||
                    modules.includes(topic.module) ||
                    (topic.module === 'admin' && role === 'ADMIN'),
                )
                .map((topic) => (
                  <details key={topic.title}>
                    <summary>{topic.title}</summary>
                    <ol>
                      {topic.steps.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ol>
                  </details>
                ))}
            </div>
          </Panel>
        </WorkspaceSection>
      </WorkspaceSections>
    </>
  );
}
