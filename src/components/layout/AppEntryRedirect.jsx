import { Navigate } from 'react-router-dom';
import { useAssessment } from '../../context/AssessmentContext';
import { isTrackingMode } from '../../config/dashboardNav';
import { consumeOAuthReturnTo } from '../../utils/oauthReturnTo';

// Resolve only the app's entrance. Explicit tabs, deep links and app resumes
// keep their own route; ProtectedRoute still handles onboarding and recovery.
export default function AppEntryRedirect() {
    const { session, isGuest, userProfile, loadingAuth, loadingData, loadingProfile } = useAssessment();
    if (loadingAuth || loadingData || loadingProfile) return <div className="page-loader" />;
    if (session && !isGuest) {
        const returnTo = consumeOAuthReturnTo();
        if (returnTo) return <Navigate to={returnTo} replace />;
    }
    const agentFirst = Boolean(session && !isGuest && isTrackingMode(userProfile));
    return <Navigate to={agentFirst ? '/dashboard/agent' : '/dashboard'} replace />;
}
