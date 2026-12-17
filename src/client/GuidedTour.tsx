import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { X } from 'lucide-react';

interface Step {
  target: string;
  title: string;
  text: string;
  open?: string;
  section?: string;
  route?: string;
}
const anchor = (name: string) => `[data-guide="${name}"]`;
const field = (name: string) => `${anchor(`field-${name}`)}`;
const panel = (name: string) => anchor(`panel-${name}`);
const sectionGuides: Record<string, [string, string, string][]> = {
  dashboard: [
    [
      'overview',
      'Analytics overview',
      'Review cash-basis revenue collected, stock purchases, operating expenses, net cash income, and patient group totals for any date range.',
    ],
    [
      'expenses',
      'Clinic expenses',
      'Record stock purchases, rent, salaries, utilities, or other operating costs so net cash income stays accurate.',
    ],
  ],
  patients: [
    [
      'directory',
      'Patient directory',
      'Search, filter and sort patients. Open profile to review identity, contact details, address and clinical history. Edit details updates the saved record.',
    ],
    [
      'registration',
      'Patient registration',
      'Create a patient after checking the directory. Select nationality and country, review identity details and country code, and record safety information.',
    ],
  ],
  appointments: [
    [
      'visits',
      'Scheduled visits',
      'Search, filter and sort saved appointments. Review patient, GP and visit times. Rooms are chosen when calling patients.',
    ],
    [
      'booking',
      'Book appointment',
      'Choose a patient and GP, then set start and end times. GP time conflicts are checked. Due appointments suggest patient check-in in Clinic overview.',
    ],
  ],
  queue: [
    [
      'queue',
      'Live queue',
      'Review current tickets, assign room and GP, and move patients through triage, consultation, dispensing and payment. Skip and undo controls correct waiting-room actions.',
    ],
    [
      'check-in',
      'Check in patient',
      'Select a registered patient and priority to start a visit. One active visit per patient is allowed.',
    ],
  ],
  clinical: [
    [
      'consultations',
      'Patient history',
      'Choose a patient to load their history and latest record tools. Open consultation displays its details in a popout.',
    ],
    [
      'create',
      'New consultation',
      'GPs create a separate consultation here. Select a patient, record SOAP findings and medicines, and save before using the record tabs.',
    ],
    [
      'notes',
      'Notes & prescription',
      'Choose a patient to review their latest consultation. Review SOAP notes and medicine instructions; the attending GP can edit drafts. Signed notes remain permanent.',
    ],
    [
      'documents',
      'Documents',
      'Choose a patient to review their latest consultation. Issue letters from signed records, preview their contents, download PDFs separately, and review or revoke issued documents.',
    ],
    [
      'logs',
      'Medication logs',
      'Choose a patient to review their latest consultation. Review one medication timeline for prescribing, stock activity and patient-reported or staff-observed Taken or Missed doses. Dose logs do not change stock.',
    ],
  ],
  inventory: [
    [
      'stock',
      'Stock catalogue',
      'Search stock and open item details in a popout. Choose Restock beside an item, or Receive stock, to record deliveries.',
    ],
    [
      'supplies',
      'Use supplies',
      'Record physical usage of consumables and retail products with quantity and reason. Medicines follow signed-prescription dispensing instead.',
    ],
    [
      'dispense',
      'Dispense medicines',
      'This default section suggests patients after their GP signs. Review medicines and allergies, then confirm dispensing to send the visit to billing.',
    ],
    [
      'history',
      'Prescription history',
      'Find pending and dispensed prescriptions. View their prescribing, reservation and dispensing activity separately from patient medication-taking records.',
    ],
  ],
  billing: [
    [
      'invoices',
      'Invoice history',
      'Search, filter and sort saved invoices. Preview receipt first, then open or download the printable PDF separately.',
    ],
    [
      'checkout',
      'Patient checkout',
      'This default section suggests patients after dispensing, or signing without medicines. Prepare checkout fills patient, GP and medicine charges. Review charges and confirm payment.',
    ],
  ],
  admin: [
    [
      'staff',
      'Staff accounts',
      'Create staff with appropriate role and branch, edit names and remove or restore access. GP accounts also populate practitioner choices.',
    ],
    [
      'clinic',
      'Clinic settings',
      'Edit the clinic name used across your workspace and new documents. Historical receipt snapshots remain preserved.',
    ],
    [
      'branches',
      'Branches',
      'Create branches, edit their names and addresses, or remove and restore them while preserving history. Current, final or active-staff branches remain protected.',
    ],
    [
      'rooms',
      'Consultation rooms',
      'Create and rename rooms or remove unused rooms. Historical rooms archive; busy rooms and future bookings prevent removal.',
    ],
    [
      'catalogs',
      'Catalog choices',
      'Maintain billing categories, drugs, inventory units, lab panels, specimen types and referral destinations. Archived choices remain in history and disappear from new selections.',
    ],
    [
      'registration',
      'Patient registration QR',
      'Enable phone registration for this branch and share its QR code. Patients receive a reserved ticket and must visit reception for identity verification before entering the active queue.',
    ],
    [
      'access',
      'Role access',
      'Choose which visible modules each role can access. Branch scope and clinical permissions remain enforced independently.',
    ],
    [
      'audit',
      'Audit trail',
      'Search, filter and sort recorded actions. Audit records show who acted and when, and cannot be edited through this guide.',
    ],
  ],
};
export const tourNames: Record<string, string> = {
  workflow: 'End-to-end clinic flow (5 roles)',
  dashboard: 'Dashboard & analytics',
  patients: 'Patient registration',
  appointments: 'Appointment booking',
  queue: 'Arrivals and queue',
  clinical: 'GP consultation',
  inventory: 'Stock and dispensing',
  billing: 'Patient checkout',
  admin: 'Clinic administration',
  account: 'Account security',
};
const tours: Record<string, Step[]> = {
  workflow: [
    {
      route: 'queue',
      target: anchor('clinic-flow-stepper'),
      title: '1. Five-stage clinic flow bar',
      text: 'Track every patient from Registration & Check-in -> Call to Room -> GP Consultation -> Dispensary -> Payment & Receipt. Click any stage to jump straight to that role workspace.',
    },
    {
      route: 'queue',
      section: 'check-in',
      target: anchor('quick-check-in'),
      title: '2. Combined arrivals & check-in (Patient & Receptionist)',
      text: 'All patient arrivals live in one tab: approve phone QR self-registrations, confirm due appointments, or check in walk-in patients without switching pages.',
    },
    {
      route: 'patients',
      section: 'directory',
      target: `${anchor('quick-patient-checkin')}, ${anchor('section-registration')}`,
      title: '3. One-click check-in from Patients (Receptionist)',
      text: 'After registering a new patient or searching the directory, click Check in directly on the row to issue a queue ticket immediately.',
    },
    {
      route: 'queue',
      section: 'queue',
      target: panel('live-visit-queue'),
      title: '4. Call patient to consultation room (Receptionist)',
      text: 'In Live queue & rooms, click Call to room beside a waiting ticket, choose an available consultation room and GP, and confirm. The waiting-room TV updates automatically.',
    },
    {
      route: 'clinical',
      target: `${panel('assigned-patients')}, ${panel('choose-patient')}`,
      title: '5. GP consultation & e-prescription (Doctor)',
      text: 'Doctors open their assigned patient here, review allergies, record vitals and SOAP notes, run an optional consented AI check, prescribe medicines, and sign.',
    },
    {
      route: 'inventory',
      section: 'dispense',
      target: panel('patients-ready-for-dispensing'),
      title: '6. Dispense medicines & print labels (Dispensary)',
      text: 'Dispensary staff select the signed prescription, verify allergies and dosage instructions, dispense using FEFO stock, and print medicine labels. The visit then moves to Billing.',
    },
    {
      route: 'billing',
      section: 'checkout',
      target: `${panel('patients-ready-for-billing')}, ${anchor('section-checkout')}`,
      title: '7. Collect payment & issue receipt (Cashier)',
      text: 'Cashiers pick the waiting patient in Patient checkout, review consultation and medicine charges, record Cash, Card or QR payment, and preview or download the official receipt.',
    },
  ],
  dashboard: [
    {
      target: anchor('section-overview'),
      section: 'overview',
      title: 'Analytics overview',
      text: 'Review cash-basis revenue collected, stock purchases, operating expenses, net cash income, and patient group totals for any date range.',
    },
    {
      target: panel('income-and-activity'),
      section: 'overview',
      title: 'Filter by date range',
      text: 'Adjust From date and To date, then click Apply dates to recalculate financial and activity totals for your clinic branch.',
    },
    {
      target: anchor('section-expenses'),
      section: 'expenses',
      title: 'Record clinic expenses',
      text: 'Switch to Expenses to log stock purchases, rent, salaries, utilities, or other operating costs so net income stays accurate.',
    },
  ],
  patients: [
    {
      target: '[aria-label="Search patients"]',
      title: 'Search before registering',
      text: 'Find existing patients by name, IC/passport or phone. This helps prevent duplicate records.',
    },
    {
      target: anchor('section-registration'),
      title: 'Register a first visit',
      text: 'This button opens the patient form. The next steps open it for you, without saving a record.',
    },
    {
      target: field('first-name'),
      open: 'section-registration',
      title: 'Record the legal name',
      text: 'Use the identity document. Last name can stay blank for a single legal name.',
    },
    {
      target: field('nationality'),
      open: 'section-registration',
      title: 'Choose identity type',
      text: 'Malaysian IC formats 12 digits and derives birth date and gender. Passport details are entered manually; check the birth century.',
    },
    {
      target: field('postcode'),
      open: 'section-registration',
      title: 'Review the address',
      text: 'Malaysian postcode lookup assists city and state. Choose a locality when several match; manual corrections remain available.',
    },
    {
      target: field('allergies'),
      open: 'section-registration',
      title: 'Capture safety details',
      text: 'Record allergies and chronic conditions, then review notification consent. Close the tour and review all details before saving.',
    },
  ],
  appointments: [
    {
      target: anchor('section-booking'),
      title: 'Open a booking',
      text: 'Book an appointment for an existing patient. The tour opens this form without creating a booking.',
    },
    {
      target: `${panel('new-appointment')} ${field('search-patient')}`,
      open: 'section-booking',
      title: 'Search and select the patient',
      text: 'Type a name, identity number or phone, then choose the matching patient from the selector.',
    },
    {
      target: `${panel('new-appointment')} ${field('practitioner')}`,
      open: 'section-booking',
      title: 'Assign a GP',
      text: 'Active GP accounts in this branch appear here. Rooms are optional; archived rooms are excluded.',
    },
    {
      target: field('starts'),
      open: 'section-booking',
      title: 'Confirm the time',
      text: 'Set start and end times. Practitioner and room overlaps prevent booking. The guide never confirms a booking.',
    },
    {
      target: panel('scheduled-visits'),
      title: 'Review scheduled visits',
      text: 'This list shows server records for your branch. An empty list means no visits are currently returned.',
    },
  ],
  queue: [
    {
      target: anchor('section-check-in'),
      title: 'Check in an arrival',
      text: 'Use this button for a registered patient. This guide opens the form but never adds a queue ticket.',
    },
    {
      target: `${panel('check-in')} ${field('patient')}`,
      open: 'section-check-in',
      title: 'Choose the correct patient',
      text: 'Confirm the patient and priority before adding a ticket. One active visit per patient is allowed.',
    },
    {
      target: panel('live-visit-queue'),
      title: 'Choose room and GP',
      text: 'Choose Call to room beside a waiting patient. Their room and doctor choices open below that row. Select both and confirm; occupied rooms cannot be chosen.',
    },
    {
      target: panel('live-visit-queue'),
      title: 'Move the visit forward',
      text: 'Check in, call the patient, start consultation, then move to medicines and payment. Skip and undo actions correct arrivals; this tour never changes statuses.',
    },
  ],
  clinical: [
    {
      target: `${panel('new-consultation')} ${field('patient')}, ${panel('consultation-note')}`,
      title: 'Choose a patient or draft',
      text: 'Review patient identity and allergies before charting. Only the attending GP can write or sign clinical notes.',
    },
    {
      target: field('s-subjective'),
      title: 'Record SOAP findings',
      text: 'Write subjective history, objective findings, assessment and plan. Existing signed consultations cannot be overwritten.',
    },
    {
      target: field('medicine'),
      title: 'Prescribe from the catalog',
      text: 'Choose medicine, form, purpose, quantity per serving, frequency, days and instructions. Pill supply is calculated; other forms use a separate stock quantity. Set item prices and consultation/procedure fees before signing. Each medicine appears once.',
    },
    {
      target: field('note-status'),
      title: 'Review before signing',
      text: 'Keep the note as a draft while working. Signing makes it permanent, reserves all prescribed medicines and sends the linked active visit to dispensary.',
    },
    {
      target: panel('clinical-documents'),
      title: 'Issue documents separately',
      text: 'Select a signed consultation to issue documents. Issuance opens a letter preview; PDF download is a separate action. The guide never signs or issues anything.',
    },
  ],
  inventory: [
    {
      target: anchor('open-inventory-item'),
      title: 'Add a catalog item',
      text: 'Catalog medicines, consumables and retail products such as lab coats. Adding an item does not create available stock.',
    },
    {
      target: field('item-name'),
      open: 'open-inventory-item',
      title: 'Describe the medicine',
      text: 'Record its name, SKU, active ingredient, unit and price. The tour opens this form without saving an item.',
    },
    {
      target: anchor('receive-stock'),
      title: 'Receive a batch',
      section: 'stock',
      text: 'Restock the selected item. Choose No batch number when absent, or No expiry for undated supplies and retail stock.',
    },
    {
      target: `${panel('use-supplies-and-retail-stock')} .panel-heading`,
      title: 'Record supplies or retail usage',
      text: 'Choose a consumable or retail item, quantity and reason to record physical usage. Medication must use signed-prescription dispensing; the guide never submits usage.',
    },
    {
      target: panel('patients-ready-for-dispensing'),
      title: 'Review pending prescriptions',
      text: 'Only signed prescriptions not already dispensed appear here. Prescription history and activity below includes completed work and clinic stock events. The clinical medication-taking log separately records patient reports or staff observations without changing stock. Empty work is legitimate.',
    },
    {
      target: `${panel('stock-catalogue')} .panel-heading`,
      title: 'Check remaining stock',
      text: 'Available excludes signed-prescription reservations. Unexpired stock is eligible physical stock; Reserved is held for prescriptions. Dispensing reduces physical stock once.',
    },
  ],
  billing: [
    {
      target: anchor('section-checkout'),
      title: 'Open patient checkout',
      text: 'Create itemized charges and payments together. The guide opens a form but never creates an invoice.',
    },
    {
      target: `${panel('patient-checkout')} ${field('patient')}`,
      open: 'section-checkout',
      title: 'Confirm patient and practitioner',
      text: 'Choose the correct patient and GP before entering invoice lines.',
    },
    {
      target: '.invoice-line',
      open: 'section-checkout',
      title: 'Enter itemized charges',
      text: 'Record description, quantity, price and category. Add more lines only when needed.',
    },
    {
      target: '.payment-line',
      open: 'section-checkout',
      title: 'Split the payment',
      text: 'Full payment fills the invoice total using the chosen method. Replacing split payments requires confirmation. Cash, card and QR amounts must exactly match the total.',
    },
    {
      target: panel('invoices'),
      title: 'Review saved receipts',
      text: 'Successful checkout adds a persisted invoice. Receipt links use recorded payments; card and QR entries do not authorize a gateway charge.',
    },
  ],
  admin: [
    {
      target: `${panel('create-staff-account')} ${field('role')}`,
      title: 'Create staff with the right role',
      text: 'GP accounts require a registration number and appear automatically as practitioners when active in their branch.',
    },
    {
      target: panel('consultation-rooms'),
      title: 'Maintain rooms',
      text: 'Create, rename or archive consultation rooms. Active occupancy or future bookings prevent room changes.',
    },
    {
      target: panel('role-module-access'),
      title: 'Grant workflow access',
      text: 'Save modules by role. Branch membership still applies; only GPs write clinical notes and only administrators change these settings.',
    },
    {
      target: panel('staff-access'),
      title: 'Review staff access',
      text: 'Deactivate accounts that no longer need access. Self-deactivation and loss of the final administrator are protected.',
    },
    {
      target: panel('audit-trail'),
      title: 'Inspect recorded actions',
      text: 'Review scoped audit records. This guide does not change staff, rooms or permissions.',
    },
  ],
  account: [
    {
      target: field('current-password'),
      title: 'Verify your current password',
      text: 'Password changes require the current password. Do not share staff accounts.',
    },
    {
      target: field('new-password'),
      title: 'Choose a new password',
      text: 'Use 14–128 characters. A successful change ends sessions and requires signing in again. The guide does not submit the form.',
    },
  ],
};
export function startTour(module: string) {
  window.dispatchEvent(new CustomEvent('clinic:start-tour', { detail: module }));
}

export function GuidedTour({
  module,
  role,
  onClose,
}: {
  module: string;
  role: string;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<DOMRect>();
  const [missing, setMissing] = useState(false);
  const [keyboardOffset, setKeyboardOffset] = useState(12);
  const card = useRef<HTMLDivElement>(null);
  const target = useRef<HTMLElement | null>(null);
  const taskSteps =
    role !== 'DOCTOR' && module === 'clinical'
      ? [
          tours.clinical[0],
          {
            target: panel('clinical-documents'),
            title: 'Review clinical records',
            text: 'Your module grant permits review. Only an attending GP can edit, sign or issue clinical documents.',
          },
        ]
      : role !== 'ADMIN' && module === 'inventory'
        ? tours.inventory.filter(
            (step) =>
              step.open !== 'open-inventory-item' &&
              !step.target.includes('field-item-name') &&
              !step.target.includes('open-inventory-item'),
          )
        : tours[module] || [];
  const steps: Step[] = [
    ...(module === 'clinical' && role === 'DOCTOR'
      ? [
          {
            target: panel('assigned-patients'),
            title: 'Patients assigned to you',
            text: 'Patients sent to your room appear here. Start consultation fills the patient and visit details; Open consultation resumes an existing note. Saving still requires your confirmation.',
          },
        ]
      : []),
    ...(sectionGuides[module] || []).map(([id, title, text]) => ({
      target: anchor(`section-${id}`),
      title,
      text,
      // Do not clear an encounter or open an unavailable tab during the guide.
      section: module === 'clinical' ? undefined : id,
    })),
    ...(module === 'clinical'
      ? [
          {
            target: panel('choose-patient'),
            title: 'Select patient, then consultation',
            text: 'Search and select a patient first. Their history appears below. Open consultation unlocks record tools; New consultation creates a separate record for this patient.',
            section: 'consultations',
          },
        ]
      : taskSteps),
  ];
  const step = steps[index];
  useLayoutEffect(() => {
    if (!step) return;
    setRect(undefined);
    setMissing(false);
    let stopped = false,
      prepared = false,
      scrolled = false;
    const deadline = Date.now() + 3500;
    const update = () => {
      if (stopped) return;
      if (step.route && location.hash.slice(1) !== step.route) {
        location.hash = step.route;
        return;
      }
      if (step.section && !prepared) {
        const sectionControl = document.querySelector<HTMLButtonElement>(
          anchor(`section-${step.section}`),
        );
        if (sectionControl && !sectionControl.disabled) {
          sectionControl.click();
          prepared = true;
        }
      }
      const matches = Array.from(document.querySelectorAll<HTMLElement>(step.target));
      let element = matches.find(
        (e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden',
      );
      if (!element) {
        const section = matches[0]?.closest<HTMLElement>('[data-workspace-section][hidden]');
        const controlId = section?.getAttribute('aria-labelledby');
        const control = controlId
          ? (document.getElementById(controlId) as HTMLButtonElement | null)
          : null;
        if (control && !control.disabled) control.click();
      }
      if (element && element.offsetHeight > innerHeight * 0.45)
        element = element.querySelector<HTMLElement>('.panel-heading, .field') || element;
      if (!element && step.open && !prepared) {
        const opener = document.querySelector<HTMLButtonElement>(anchor(step.open));
        if (opener && !opener.disabled) {
          opener.click();
          prepared = true;
        }
      }
      target.current = element || null;
      if (element) {
        if (!scrolled) {
          element.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
          if (window.innerWidth <= 600) window.scrollBy(0, 100);
          scrolled = true;
        }
        const bounds = element.getBoundingClientRect();
        const banner = document.querySelector('.demo-banner')?.getBoundingClientRect().bottom || 0;
        const viewportBottom =
          (window.visualViewport?.height || innerHeight) + (window.visualViewport?.offsetTop || 0);
        setKeyboardOffset(Math.max(12, innerHeight - viewportBottom + 12));
        const bottom =
          window.innerWidth <= 600
            ? card.current?.getBoundingClientRect().top || viewportBottom
            : viewportBottom;
        const visible =
          bounds.bottom > banner &&
          bounds.top < bottom &&
          bounds.right > 0 &&
          bounds.left < innerWidth;
        setRect(visible ? bounds : undefined);
        setMissing(!visible);
      } else if (Date.now() > deadline) {
        setRect(undefined);
        setMissing(true);
      }
    };
    const timer = window.setInterval(update, 250);
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    window.visualViewport?.addEventListener('resize', update);
    update();
    card.current?.focus({ preventScroll: true });
    return () => {
      stopped = true;
      clearInterval(timer);
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
      window.visualViewport?.removeEventListener('resize', update);
    };
  }, [index, module, role]);
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [onClose]);
  if (!step) return null;
  const cardWidth = Math.min(372, innerWidth - 24);
  const cardHeight = card.current?.offsetHeight || 270;
  const banner = document.querySelector('.demo-banner')?.getBoundingClientRect().bottom || 0;
  const minTop = banner + 12;
  const maxTop = Math.max(minTop, innerHeight - cardHeight - 12);
  const maxLeft = Math.max(12, innerWidth - cardWidth - 12);

  function computeCardPosition(): { left: number; top: number } {
    if (!rect) {
      return {
        left: Math.max(12, (innerWidth - cardWidth) / 2),
        top: Math.max(minTop, Math.min(maxTop, (innerHeight - cardHeight) / 2)),
      };
    }
    const pad = 16;
    const spot = {
      left: Math.max(4, rect.left - 8),
      top: Math.max(4, rect.top - 8),
      right: Math.min(innerWidth - 4, rect.right + 8),
      bottom: Math.min(innerHeight - 4, rect.bottom + 8),
    };
    const clamp = (x: number, y: number) => ({
      left: Math.max(12, Math.min(maxLeft, x)),
      top: Math.max(minTop, Math.min(maxTop, y)),
    });
    const candidates = [
      // Below spotlight
      clamp(spot.left, spot.bottom + pad),
      // Above spotlight
      clamp(spot.left, spot.top - cardHeight - pad),
      // Right of spotlight
      clamp(spot.right + pad, spot.top),
      // Left of spotlight
      clamp(spot.left - cardWidth - pad, spot.top),
      // Bottom-right corner fallback
      clamp(maxLeft, maxTop),
      // Top-right corner fallback
      clamp(maxLeft, minTop),
    ];
    const overlapArea = (c: { left: number; top: number }) => {
      const ix = Math.max(0, Math.min(c.left + cardWidth, spot.right + 8) - Math.max(c.left, spot.left - 8));
      const iy = Math.max(0, Math.min(c.top + cardHeight, spot.bottom + 8) - Math.max(c.top, spot.top - 8));
      return ix * iy;
    };
    let best = candidates[0];
    let bestOverlap = overlapArea(best);
    for (const c of candidates) {
      const area = overlapArea(c);
      if (area === 0) return c;
      if (area < bestOverlap) {
        bestOverlap = area;
        best = c;
      }
    }
    return best;
  }

  function focusHighlightedControl() {
    const element = target.current;
    if (!element) return;
    const focusableSelector =
      'input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled), a[href]';
    const focusTarget =
      (element.matches(focusableSelector) ? element : null) ||
      element.querySelector<HTMLElement>(focusableSelector) ||
      element.closest('.panel')?.querySelector<HTMLElement>(focusableSelector) ||
      element;
    if (!focusTarget.matches(focusableSelector) && !focusTarget.hasAttribute('tabindex')) {
      focusTarget.setAttribute('tabindex', '-1');
    }
    focusTarget.scrollIntoView({
      block: 'center',
      inline: 'nearest',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
    focusTarget.focus({ preventScroll: true });
    focusTarget.classList.remove('tour-focus-pulse');
    void focusTarget.offsetWidth;
    focusTarget.classList.add('tour-focus-pulse');
    window.setTimeout(() => focusTarget.classList.remove('tour-focus-pulse'), 1200);
  }

  const { left, top } = computeCardPosition();
  return (
    <div className="guided-tour">
      {rect ? (
        <div
          className="tour-spotlight"
          aria-hidden="true"
          style={{
            left: Math.max(4, rect.left - 8),
            top: Math.max(4, rect.top - 8),
            width: Math.min(rect.width + 16, innerWidth - 8),
            height: Math.min(rect.height + 16, innerHeight - 8),
            borderRadius: rect.height <= 64 ? '999px' : '24px',
          }}
        >
          <span className="tour-spotlight-badge">{index + 1}</span>
        </div>
      ) : (
        <div className="tour-backdrop" aria-hidden="true" />
      )}
      <div
        ref={card}
        className="tour-card"
        role="dialog"
        aria-modal="false"
        aria-labelledby="tour-title"
        aria-describedby="tour-description"
        tabIndex={-1}
        style={
          {
            left,
            top,
            '--tour-bottom': `${keyboardOffset}px`,
            '--tour-banner': `${banner}px`,
          } as CSSProperties
        }
      >
        <div className="tour-heading">
          <span>
            {tourNames[module]} · {index + 1} / {steps.length}
          </span>
          <button
            className="icon-button secondary"
            aria-label="Close visual guide"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>
        <div aria-live="polite">
          <h2 id="tour-title">{step.title}</h2>
          <p id="tour-description">{step.text}</p>
        </div>
        {missing && (
          <p className="tour-unavailable" role="status">
            This control is unavailable in the current view. You can continue or close the guide.
          </p>
        )}
        <button
          type="button"
          className="secondary tour-focus"
          disabled={!rect}
          onClick={focusHighlightedControl}
        >
          Focus highlighted control
        </button>
        <div className="tour-actions">
          <button className="secondary" disabled={index === 0} onClick={() => setIndex(index - 1)}>
            Back
          </button>
          <button onClick={() => (index === steps.length - 1 ? onClose() : setIndex(index + 1))}>
            {index === steps.length - 1 ? 'Finish guide' : 'Next'}
          </button>
          <button className="secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
