# Simplified Clinic Flow, Circled Function Guide & 5-Role User Stories

## 1. Simplified End-to-End Clinic Flow

Front-desk actions (`RegistrationInbox`, due appointments, walk-in check-in, and quick patient check-in) are combined into **two focused views** backed by a live **5-stage Clinic Flow Bar** on `Today's clinic` (`#queue`):

```mermaid
flowchart LR
  S1["1. Register & Check-in\n(Patient QR / Receptionist)"]
  S2["2. Call to Room\n(Receptionist)"]
  S3["3. GP Consultation\n(Doctor)"]
  S4["4. Dispensary\n(Dispensary)"]
  S5["5. Payment & Receipt\n(Cashier)"]

  S1 -->|"Ticket issued (REGISTERED)"| S2
  S2 -->|"Room & GP assigned (CALLED_TO_ROOM)"| S3
  S3 -->|"Signed with Rx (DISPENSARY_WAITING)"| S4
  S3 -->|"Signed without Rx (PAYMENT_WAITING)"| S5
  S4 -->|"FEFO dispensed + labels (PAYMENT_WAITING)"| S5
  S5 -->|"Payment recorded (COMPLETED)"| Done["Visit Completed"]
```

### What Was Combined
- **Today's clinic (`#queue`)**:
  - Added a clickable **5-Stage Clinic Flow Bar** (`[data-guide="clinic-flow-stepper"]`) showing live counts for every stage and one-click jumps to `#clinical`, `#inventory`, and `#billing`.
  - Combined **Online QR registrations**, **Due appointments ready for check-in**, and **Walk-in check-in** into one **`Arrivals & check-in`** tab (with a red badge count on the header button when arrivals wait).
  - Kept **`Live queue & rooms`** as the default above-the-fold view for calling patients to rooms and tracking room occupancy.
- **Patients (`#patients`)**:
  - Added one-click **`Check in`** directly on every patient directory row and on the post-registration confirmation banner, eliminating the need to register a patient on one screen and search them again in Queue.
- **Interactive Circled Guide (`User guide` -> `Start circled flow guide`)**:
  - Launches a pulsing numbered circle highlight (`.tour-spotlight` + `.tour-spotlight-badge`) across all 5 stages (`workflow` tour), stepping automatically through `#queue`, `#patients`, `#clinical`, `#inventory`, and `#billing`.

---

## 2. Circled Function Reference (In-App Walkthrough)

Launch via **User guide -> Start circled flow guide** (or **Circle functions on screen**):

| Circle # | Screen | Highlighted Control (`data-guide`) | Role | Purpose |
| :---: | --- | --- | --- | --- |
| **1** | `Today's clinic` (`#queue`) | `clinic-flow-stepper` | All Staff | Track live counts across all 5 stages and jump directly to each workspace. |
| **2** | `Today's clinic` (`#queue`) | `quick-check-in` | Patient / Receptionist | Open the combined `Arrivals & check-in` tab (QR inbox, due appointments, walk-ins). |
| **3** | `Patients` (`#patients`) | `quick-patient-checkin` | Receptionist | Check in a registered or returning patient with one click directly from the directory. |
| **4** | `Today's clinic` (`#queue`) | `panel-live-queue` | Receptionist | Click `Call to room`, pick an available room and GP, and announce on Waiting Room TV. |
| **5** | `Clinical workspace` (`#clinical`) | `panel-assigned-patients` | Doctor (GP) | Open called patient, chart vitals/SOAP, prescribe medicines, and sign to auto-route to Dispensary. |
| **6** | `Dispensary` (`#inventory`) | `panel-patients-ready-for-dispensing` | Dispensary | Verify allergies and dosage, dispense FEFO stock, print labels, and auto-route to Cashier. |
| **7** | `Billing & payments` (`#billing`) | `section-checkout` | Cashier | Prepare itemised checkout, collect Cash/Card/QR payment, issue receipt, and complete visit. |

---

## 3. End-to-End User Stories (5 Roles)

### Role 1: Patient
**User Story:**  
*As a Patient, I want to register quickly via QR or at reception, follow my ticket on the waiting-room TV, consult my doctor, collect labelled medicines, and receive an itemised receipt, so that my clinic visit is clear and stress-free.*

**Operational Steps:**
1. **Self-register (optional):** Scan the branch QR code (`/register`), enter identity (Malaysian 12-digit IC or passport), contact details, and allergies, and receive a reserved queue ticket.
2. **Verify at reception:** Present IC/passport at the front desk (or walk in directly) so the receptionist confirms identity and activates the queue ticket.
3. **Wait & monitor TV:** Watch the Waiting Room TV (`/display`) for ticket number and assigned consultation room.
4. **Consult GP:** Enter the assigned consultation room when called and review diagnosis/treatment with the doctor.
5. **Collect medicines:** Wait at the dispensary counter when prescribed; receive labelled medicines with dosage instructions.
6. **Pay & collect receipt:** Settle charges at the cashier counter (Cash, Card, or QR) and collect the printed or digital receipt.

---

### Role 2: Receptionist
**User Story:**  
*As a Receptionist, I want QR arrivals, scheduled appointments, walk-in registration, and room calling in one combined flow, so that I can check in patients and assign them to available doctors without switching across fragmented screens.*

**Operational Steps:**
1. **Handle arrivals (`Today's clinic` -> `Arrivals & check-in`):**
   - Approve pending QR self-registrations after verifying IC/passport (linking existing patient profiles when matched) to activate the reserved ticket.
   - Click `Check in patient` on due scheduled appointments.
   - Use `Walk-in check-in` for returning walk-ins, or click `Register new patient` for first-time visitors.
2. **One-click check-in from directory (`Patients`):** After registering or finding a patient, click `Check in` directly on the row or confirmation banner.
3. **Call patient to room (`Today's clinic` -> `Live queue & rooms`):**
   - Check the live room status strip for an available room.
   - Click `Call to room` beside the next waiting ticket, choose an available consultation room and GP, and confirm.
   - The Waiting Room TV (`/display`) announces the ticket and room automatically.
4. **Manage exceptions:** Use `Skip`, `Undo skip`, or `Undo call` if a patient misses their call.

---

### Role 3: Doctor (GP)
**User Story:**  
*As a Doctor, I want my assigned patients to appear automatically with allergy alerts, SOAP charting, and e-prescribing in one workspace, so that signing a consultation locks the record, reserves stock, and hands the patient straight to Dispensary.*

**Operational Steps:**
1. **Open assigned patient:** Open `Clinical workspace` (`#clinical`) -> `Assigned patients` (or click Stage 3 on `Today's clinic`) and select the called patient.
2. **Review safety banner:** Confirm patient identity, allergies, chronic conditions, and prior consultation history.
3. **Chart consultation:** Record blood pressure (`SYS/DIA`), vitals, and SOAP clinical findings. Save as draft if needed.
4. **Prescribe medicines:** Add one or more prescription rows with quantity, times per day, meal timing, dosage instructions, and supply days. Allergy and stock availability checks run automatically.
5. **Sign & hand off:** Click `Sign consultation`. Signing permanently locks the note, reserves prescribed stock, and automatically advances the visit to `DISPENSARY_WAITING` (or `PAYMENT_WAITING` if no medicines were prescribed).
6. **Issue clinical documents (optional):** Generate Medical Certificates (MC), referral letters, or lab orders from the signed consultation.

---

### Role 4: Dispensary (Nurse / Dispenser)
**User Story:**  
*As Dispensary staff, I want signed prescriptions to queue automatically with allergy alerts and FEFO stock deduction, so that I can dispense safely, print accurate medicine labels, and hand the patient straight to Cashier.*

**Operational Steps:**
1. **View ready prescriptions:** Open `Dispensary` (`#inventory`) -> `Dispense medicines` (Stage 4). Signed GP prescriptions appear automatically.
2. **Verify safety & instructions:** Select the patient, verify patient identity, GP name, recorded allergies, and dosage instructions.
3. **Dispense & print labels:** Click `Dispense medicines`. The system deducts physical stock using First Expiry, First Out (FEFO), blocks expired or insufficient stock, and opens printable medicine labels.
4. **Automatic hand-off:** Upon dispensing, the visit moves automatically to `PAYMENT_WAITING` for the Cashier.

---

### Role 5: Cashier
**User Story:**  
*As a Cashier, I want completed consultations and dispensed medicines to pre-fill checkout automatically, so that I can collect payment accurately, issue an official receipt, and close the patient's visit.*

**Operational Steps:**
1. **Select waiting patient:** Open `Billing & payments` (`#billing`) -> `Patient checkout` (Stage 5). Patients ready for payment appear automatically.
2. **Prepare checkout:** Select the patient and click `Prepare checkout` to auto-populate consultation fees and dispensed medicine charges.
3. **Collect payment:** Review the itemised total, record Cash, Card, or QR payment (or split payments summing to the exact invoice total), and confirm checkout.
4. **Issue receipt & close visit:** Preview the receipt, download or print the PDF for the patient, and the visit ticket automatically marks `COMPLETED`.
