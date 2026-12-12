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
    if (error.response) {
      const status = error.response.status;
      const data = error.response.data || {};
      if (status === 401) {
        const redirect = data.redirect || '/auth/login';
        if (!window.location.pathname.startsWith('/auth/')) {
          window.dispatchEvent(new CustomEvent('app:unauthorized', { detail: { redirect, message: data.error } }));
        }
      } else if (status === 403) {
        window.dispatchEvent(
          new CustomEvent('app:forbidden', {
            detail: {
              message: data.error || 'Bạn không có quyền thực hiện thao tác này.',
              accountLocked: Boolean(data.accountLocked),
            },
          })
        );
      }
    }
    return Promise.reject(error);
  }
);

export default api;
