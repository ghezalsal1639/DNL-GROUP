const fs = require('fs');
let code = fs.readFileSync('src/components/ArrivalConfirmation.tsx', 'utf8');

const target1 = `onUpdateArrivedShipmentGoods?: (shipmentId: string, updatedGoods: Good[]) => void;`;
const replacement1 = `onEditArrivedShipmentWeights?: (updatedShipment: PassagerShipment) => void;`;

const target2 = `onUpdateArrivedShipmentGoods,`;
const replacement2 = `onEditArrivedShipmentWeights,`;

const target3 = `      {editingArrivedWeightsShipment && onUpdateArrivedShipmentGoods && (
        <EditArrivedWeightsModal
          shipment={editingArrivedWeightsShipment}
          goods={goods}
          onClose={() => setEditingArrivedWeightsShipment(null)}
          onSave={(shipmentId, updatedGoods) => {
            onUpdateArrivedShipmentGoods(shipmentId, updatedGoods);
            setEditingArrivedWeightsShipment(null);
          }}
        />
      )}`;

const replacement3 = `      {editingArrivedWeightsShipment && onEditArrivedShipmentWeights && (
        <EditArrivedWeightsModal
          shipment={editingArrivedWeightsShipment}
          onClose={() => setEditingArrivedWeightsShipment(null)}
          onSave={(updatedShipment) => {
            onEditArrivedShipmentWeights(updatedShipment);
            setEditingArrivedWeightsShipment(null);
          }}
        />
      )}`;

code = code.replace(target1, replacement1);
code = code.replace(target2, replacement2);
code = code.replace(target3, replacement3);
fs.writeFileSync('src/components/ArrivalConfirmation.tsx', code, 'utf8');
