const fs = require('fs');
let code = fs.readFileSync('src/components/layout/AppRouter.tsx', 'utf8');

const target = `onUpdateArrivedShipmentGoods={(shipmentId, updatedGoods) => { appState.setGoods(updatedGoods); const shipment = passagerShipments.find(s => s.id === shipmentId); if (shipment) { const fin = getShipmentFinancials(shipment, updatedGoods, passagers); appState.setTreasuryTransactions(prev => prev.map(t => (t.shipmentId === shipmentId && t.category === 'مصاريف شحن') ? { ...t, amount: fin.grossEarned } : t)); } }}`;
const replacement = `onEditArrivedShipmentWeights={(updatedShipment) => { 
  appState.setPassagerShipments(prev => prev.map(s => s.id === updatedShipment.id ? updatedShipment : s)); 
  const fin = getShipmentFinancials(updatedShipment); 
  appState.setTreasuryTransactions(prev => prev.map(t => (t.shipmentId === updatedShipment.id && t.category === 'مصاريف شحن') ? { ...t, amount: fin.grossEarned } : t)); 
}}`;

code = code.replace(target, replacement);
fs.writeFileSync('src/components/layout/AppRouter.tsx', code, 'utf8');
