import { configureStore } from '@reduxjs/toolkit';
import { loggerMiddleware } from './middleware/logger';
import leakAlarmsReducer from './slices/leakAlarmsSlice';

export const store = configureStore({
	reducer: {
		leakAlarms: leakAlarmsReducer,
	},
	middleware: (getDefaultMiddleware) =>
		getDefaultMiddleware({ serializableCheck: false }).concat(loggerMiddleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;


