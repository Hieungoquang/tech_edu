import axios from 'axios';

const api = axios.create({
  baseURL: '',
  withCredentials: true,
  headers: {
    'X-Requested-With': 'XMLHttpRequest',
  },
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      const redirect = error.response.data?.redirect;
      if (redirect && !window.location.pathname.startsWith('/auth/')) {
        window.dispatchEvent(new CustomEvent('app:unauthorized', { detail: { redirect } }));
      }
    }
    return Promise.reject(error);
  }
);

export default api;
