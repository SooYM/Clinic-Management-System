import { useState } from 'react';
import { PageTitle } from '../components';
import { WorkspaceSections, WorkspaceSection } from '../WorkspaceSections';
import { AdminDashboard, ExpenseLedger } from '../AdminAnalytics';

export default function Dashboard() {
  const [section, setSection] = useState('overview');
  return (
    <>
      <PageTitle title="Dashboard" />
      <WorkspaceSections label="Dashboard sections" value={section} onChange={setSection}>
        <WorkspaceSection id="overview" label="Analytics">
          <AdminDashboard />
        </WorkspaceSection>
        <WorkspaceSection id="expenses" label="Expenses">
          <ExpenseLedger />
        </WorkspaceSection>
      </WorkspaceSections>
    </>
  );
}
