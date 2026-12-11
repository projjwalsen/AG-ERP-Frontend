import { configureStore } from "@reduxjs/toolkit";
import authReducer from "./authSlice";
import usersReducer from "./usersSlice";
import purchasesReducer from "./purchasesSlice";
import salesReducer from "./salesSlice";
import transactionsReducer from "./transactionsSlice";
import inventoryReducer from "./inventorySlice";
import settingsReducer from "./settingsSlice";
import ledgerReducer from "./ledgerSlice";
import reportsReducer from "./reportsSlice";
import dashboardReducer from "./dashboardSlice";
import debitCreditNotesReducer from "./debitCreditNotesSlice";
import purchaseOrdersReducer from "./purchaseOrdersSlice";
import salesOrdersReducer from "./salesOrdersSlice";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    users: usersReducer,
    purchases: purchasesReducer,
    sales: salesReducer,
    transactions: transactionsReducer,
    inventory: inventoryReducer,
    settings: settingsReducer,
    ledger: ledgerReducer,
    reports: reportsReducer,
    dashboard: dashboardReducer,
    debitCreditNotes: debitCreditNotesReducer,
    purchaseOrders: purchaseOrdersReducer,
    salesOrders: salesOrdersReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false,
    }),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
