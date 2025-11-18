import type { Middleware } from '@reduxjs/toolkit';

// Custom logger middleware for development
export const loggerMiddleware: Middleware = (store) => (next) => (action: any) => {
  if (process.env.NODE_ENV === 'development') {
    const label = typeof action?.type === 'string' ? action.type : 'action';
    if (console.group) console.group(label);
    console.info('dispatching', action);
    const result = next(action);
    console.log('next state', store.getState());
    if (console.groupEnd) console.groupEnd();
    return result;
  }
  return next(action);
};