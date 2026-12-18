import { Navigate, useLocation } from 'react-router-dom';
import { useRecoilValue } from 'recoil';
import { userState } from '../store/atoms';

const ProtectedRoute = ({ children }) => {
  const token = localStorage.getItem('accessToken');
  const userType = useRecoilValue(userState) || localStorage.getItem('type');
  const location = useLocation();

  if (location.pathname.startsWith('/superadmin')) {
    if (!token || userType !== 'superadmin') {
      return <Navigate to="/superadmin/login" state={{ from: location }} replace />;
    }
    return children;
  }

  if (!token || !userType) {
    return <Navigate to="/" state={{ from: location }} replace />;
  }

  if (location.pathname.startsWith('/admin') && userType !== 'admin') {
    return <Navigate to="/" state={{ from: location }} replace />;
  }

  return children;
};

export default ProtectedRoute;
