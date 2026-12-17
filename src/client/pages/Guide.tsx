import { PageTitle, Panel, useModules, useRole } from '../components';
import { startTour, tourNames } from '../GuidedTour';
import { WorkspaceSections, WorkspaceSection } from '../WorkspaceSections';

const navigationFlow = [
  {
    step: '1',
    title: 'Pick your module in the left sidebar',
    detail:
      'Your sidebar shows only the modules enabled for your role (for example Dashboard, Clinic overview, Patients, Appointments, Clinical workspace, Dispensary, Billing & payments, or Administration). Drag or click any item to switch screens.',
  },
  {
    step: '2',
    title: 'Use the top bar for help & appearance',
    detail:
      'Click User manual anytime to return here, click Page guide to circle the exact buttons on your current screen, or tap/drag the Sun/Moon switch to toggle Light and Dark mode.',
  },
  {
    step: '3',
    title: 'Switch sub-tasks with section tabs',
    detail:
      'Inside each screen, rounded glass tabs at the top switch cleanly between related tasks (such as Live queue & rooms vs Arrivals & check-in, or Analytics vs Expenses) without losing your place.',
  },
  {
    step: '4',
    title: 'Follow the 5-stage Clinic Flow bar',
    detail:
      'On Today’s clinic, the 5-stage bar tracks every patient live from Check-in -> Call to Room -> Consultation -> Dispensary -> Payment. Completing an action automatically hands the patient to the next role.',
  },
];

const topics = [
  {
    title: 'Dashboard — Analytics & Expenses (Admin)',
    module: 'admin',
    steps: [
      'Admins land directly on Dashboard after signing in.',
      'In Analytics, set From date and To date and click Apply dates to review cash-basis revenue collected, stock purchases paid, operating expenses, net cash income, and patients by group.',
      'Switch to Expenses to record stock purchases, rent, salaries, utilities, or other clinic costs. Void erroneous entries with an audit reason instead of deleting history.',
    ],
  },
  {
    title: 'Today’s clinic — Live Queue, Arrivals & Call to Room',
    module: 'queue',
    steps: [
      'Use the 5-stage Clinic Flow bar at the top to see live counts at each stage and jump directly to Clinical workspace, Dispensary, or Billing.',
      'Open Arrivals & check-in to approve pending QR self-registrations, confirm due appointments, or check in walk-in patients.',
      'In Live queue & rooms, review room availability, click Call to room beside a waiting ticket, choose an available room and GP, and confirm. The Waiting Room TV (/display) announces the ticket and room automatically.',
      'Use Skip, Undo skip, or Undo call to correct waiting-room calls.',
    ],
  },
  {
    title: 'Patients — Directory, Registration & Quick Check-in',
    module: 'patients',
    steps: [
      'Search existing patients by name, IC/passport, or phone before registering to avoid duplicate profiles.',
      'Click Check in directly on any patient row (or on the post-registration banner) to add them straight to today’s live queue.',
      'In Patient registration, Malaysian 12-digit ICs auto-format and derive date of birth and gender; phone numbers auto-insert hyphens (-); Allergies and Chronic conditions use multi-line text boxes supporting commas or new lines.',
      'Open profile to review demographics, allergies, chronic conditions, and past encounter history, or click Edit details to update.',
    ],
  },
  {
    title: 'Appointments — Schedule & Manage Bookings',
    module: 'appointments',
    steps: [
      'Open Appointments -> Book appointment, choose a patient and registered GP, and set start and end times. Overlapping GP times are blocked automatically.',
      'On the appointment date, due patients appear automatically under Today’s clinic -> Arrivals & check-in for one-click check-in.',
    ],
  },
  {
    title: 'Clinical workspace — Consultation, Prescriptions & AI Check (Doctor)',
    module: 'clinical',
    steps: [
      'Open Assigned patients to select patients called to your room, or choose any patient manually to view Patient history or start a New consultation.',
      'Review the patient safety banner (allergies, chronic conditions) and record vitals (blood pressure SYS/DIA, temperature), SOAP clinical notes, and prescribed medicines.',
      'Click Check with AI at the top of the consultation panel to run an optional de-identified diagnosis, red-flag, and prescription safety review. Explicit doctor consent is required before every AI check; patient name, IC, and phone are never sent.',
      'Save drafts while charting, then click Sign consultation to permanently lock the note, reserve prescribed stock, and automatically route the visit to Dispensary (or Billing if no medicines).',
      'Issue Medical Certificates (MC), referral letters, or lab orders from signed encounters, and review Medication logs for dose tracking.',
    ],
  },
  {
    title: 'Dispensary — Dispense Medicines, Labels & Stock Catalogue',
    module: 'inventory',
    steps: [
      'Open Dispense medicines; signed GP prescriptions appear automatically.',
      'Select a patient, verify identity, recorded allergies, and GP dosage instructions, then click Dispense medicines to deduct stock by First Expiry, First Out (FEFO) and open printable medicine labels.',
      'Use Stock catalogue to add medicines, consumables, or retail items, receive batches with expiry dates, or adjust prices/reorder levels (Admin).',
      'Use Use supplies for consumables/retail usage (medicines always require signed prescriptions), and review Prescription history for completed dispensations.',
    ],
  },
  {
    title: 'Billing & payments — Checkout & Receipts (Cashier)',
    module: 'billing',
    steps: [
      'Open Patient checkout; patients awaiting payment appear automatically after dispensing (or signing without medicines).',
      'Select the patient and click Prepare checkout to auto-populate consultation and dispensed medicine charges.',
      'Enter Cash, Card, or QR payment amounts (split payments must equal the exact total), confirm checkout, and preview or download the official PDF receipt. The visit ticket marks COMPLETED.',
      'Search past receipts anytime under Invoice history.',
    ],
  },
  {
    title: 'Administration — Branding, AI Key, Staff, Rooms & Governance (Admin)',
    module: 'admin',
    steps: [
      'Clinic settings: update clinic name, upload a clinic logo (the app colour scheme automatically adapts to your logo colour; click Remove logo to clear it), edit letterhead/footer, and enter or remove your encrypted AI provider API key (Gemini, OpenAI, or OpenAI-Compatible).',
      'Staff accounts: create, edit, deactivate, or restore staff accounts and assign GP registration numbers or custom roles.',
      'Branches & Consultation rooms: manage branches (the sidebar Workspace switcher appears automatically when multiple branches exist) and consultation rooms.',
      'Catalog choices, Patient registration QR, Role access, and Audit trail: maintain billing categories/drug catalogs, share branch self-registration QR codes, configure per-role module access, and inspect immutable audit logs.',
    ],
  },
  {
    title: 'Account security',
    steps: [
      'Open Account security in the sidebar to change your password (minimum 14 characters).',
      'Click the Sign out button at the bottom of the sidebar when ending your shift.',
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
    stage: 'Consultation, AI Check & e-Prescription',
    story:
      'As a Doctor, I want to open my assigned patient immediately, check allergies, record vitals/SOAP notes, run an optional consented AI check, prescribe medicines, and sign once so Dispensary receives the order automatically.',
    operations: [
      'Open Clinical workspace -> Assigned patients (or click Stage 3 on Today’s clinic) and select the called patient.',
      'Review the patient banner (allergies, history) and record blood pressure, vitals, and SOAP clinical notes.',
      'Optionally click Check with AI at the top of the consultation panel (confirming per-use consent) to double-check diagnosis, red flags, and prescriptions.',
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
      ((id === 'admin' || id === 'dashboard') && role === 'ADMIN'),
  );
  return (
    <>
      <PageTitle
        title="User manual"
        description="Learn how to navigate the workspace, explore every system function, and follow the 5-role patient visit flow."
        action={
          <button type="button" onClick={() => startTour('workflow')}>
            Start circled flow guide
          </button>
        }
      />
      <WorkspaceSections label="User manual sections">
        <WorkspaceSection id="navigation" label="How to navigate">
          <Panel
            title="Simple 4-step navigation guide"
            action={
              <button type="button" onClick={() => startTour('workflow')}>
                Circle controls on screen
              </button>
            }
          >
            <p className="form-help">
              New to the system? Follow these four steps to move effortlessly between screens and
              daily clinic tasks.
            </p>
            <div className="nav-edu-grid">
              {navigationFlow.map((item) => (
                <article className="nav-edu-card" key={item.step}>
                  <span className="story-step-badge">{item.step}</span>
                  <div>
                    <h3>{item.title}</h3>
                    <p>{item.detail}</p>
                  </div>
                </article>
              ))}
            </div>
          </Panel>
          <Panel title="Quick start by role">
            <div className="visual-guide-list">
              {role === 'ADMIN' && (
                <button className="secondary" onClick={() => startTour('dashboard')}>
                  Dashboard &amp; analytics
                  <span>Circle controls</span>
                </button>
              )}
              {modules.includes('queue') && (
                <button className="secondary" onClick={() => startTour('queue')}>
                  Reception: Arrivals &amp; Call to room
                  <span>Circle controls</span>
                </button>
              )}
              {modules.includes('clinical') && (
                <button className="secondary" onClick={() => startTour('clinical')}>
                  Doctor: Consultation &amp; AI check
                  <span>Circle controls</span>
                </button>
              )}
              {modules.includes('inventory') && (
                <button className="secondary" onClick={() => startTour('inventory')}>
                  Dispensary: Dispense &amp; Labels
                  <span>Circle controls</span>
                </button>
              )}
              {modules.includes('billing') && (
                <button className="secondary" onClick={() => startTour('billing')}>
                  Cashier: Checkout &amp; Receipt
                  <span>Circle controls</span>
                </button>
              )}
            </div>
          </Panel>
        </WorkspaceSection>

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

        <WorkspaceSection id="instructions" label="All system functions">
          <Panel title="Complete function manual">
            <p className="form-help">
              Expand any module below to see how every feature works. Your sidebar shows modules
              permitted for your role.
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
                  <details key={topic.title} open={topic.module === 'admin' && role === 'ADMIN'}>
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

        <WorkspaceSection id="walkthroughs" label="Visual walkthroughs">
          <Panel title="Interactive circled screen guides">
            <p className="form-help">
              Choose a walkthrough to circle the actual controls on screen. Use Next, Back or Close;
              nothing is saved by the guide.
            </p>
            <div className="visual-guide-list">
              {available.map(([id, label]) => (
                <button className="secondary" key={id} onClick={() => startTour(id)}>
                  {label}
                  <span>Circle controls</span>
                </button>
              ))}
            </div>
          </Panel>
        </WorkspaceSection>
      </WorkspaceSections>
    </>
  );
}
