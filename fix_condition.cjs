const fs = require('fs');
let code = fs.readFileSync('src/components/ArrivalConfirmation.tsx', 'utf8');

const regex = /\{selectedShipment\.status === ShipmentStatus\.ARRIVED \? \(/;

const replacement = `{selectedShipment.status === ShipmentStatus.ARRIVED && !isEditingArrived ? (`;

code = code.replace(regex, replacement);
fs.writeFileSync('src/components/ArrivalConfirmation.tsx', code, 'utf8');
