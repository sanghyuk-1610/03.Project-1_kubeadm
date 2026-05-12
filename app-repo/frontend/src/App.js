import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import Layout from './components/Layout';
import Overview from './pages/Overview';
import Architecture from './pages/Architecture';
import K8sFeatures from './pages/K8sFeatures';
import DataLayer from './pages/DataLayer';
import CiCd from './pages/CiCd';
import './index.css';

function App() {
  const [loggedIn, setLoggedIn] = useState(!!sessionStorage.getItem('visitor'));

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Login onLogin={() => setLoggedIn(true)} />} />
        <Route path="/app" element={loggedIn ? <Layout /> : <Navigate to="/" />}>
          <Route index element={<Navigate to="/app/overview" />} />
          <Route path="overview"      element={<Overview />} />
          <Route path="architecture"  element={<Architecture />} />
          <Route path="k8s"           element={<K8sFeatures />} />
          <Route path="data"          element={<DataLayer />} />
          <Route path="cicd"          element={<CiCd />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
