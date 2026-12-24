import { parseScan } from '../src/lib/scan/parse';
const today = new Date('2026-11-29T12:00:00Z');
const trucks = [{ id: 'truck_1', name: 'Main', vin: '1FTFW1E50NFA10251', licensePlate: 'AL 71PZ482', unitNumber: 'IL-01' }, { id: 'truck_2', name: 'Trailer', vin: '5ZT2PUKB4R4003812', licensePlate: 'AL 85EV219' }];
let fails = 0;
function check(name: string, lines: string[], expect: Record<string, any>) {
  const r: any = parseScan(lines, trucks, today);
  const bad = Object.entries(expect).filter(([k, v]) => r[k] !== v);
  if (bad.length) { fails++; console.log('FAIL', name, JSON.stringify(r), bad.map(([k,v])=>`${k}: want ${v} got ${r[k]}`).join('; ')); }
  else console.log('ok  ', name, JSON.stringify(r));
}
check('JCDH permit', [
  'JEFFERSON COUNTY DEPARTMENT OF HEALTH',
  'Environmental Health Services - Food and Lodging',
  'MOBILE FOOD UNIT PERMIT',
  'Permit No: MFU-2026-0418',
  'Establishment: IRON LANTERN FOODS   VIN: 1FTFW1E50NFA10251',
  'Date Issued: 06/14/2026   Expiration Date: 06/30/2027',
  'This permit is not transferable',
], { issueDate: '2026-06-14', expirationDate: '2027-06-30', documentType: 'Health Permit', truckId: 'truck_1', number: 'Permit # MFU-2026-0418' });
check('label above value', ['City of Birmingham', 'Fire Prevention Division', 'CERTIFICATE OF INSPECTION', 'Inspection Date', '12/29/2025', 'Expires', '12/29/2026', 'Unit IL-01'],
  { issueDate: '2025-12-29', expirationDate: '2026-12-29', documentType: 'Certificate', truckId: 'truck_1' });
check('ACORD COI', ['ACORD   CERTIFICATE OF LIABILITY INSURANCE   DATE (MM/DD/YYYY)   07/28/2026', 'INSURER A : Acme Mutual', 'TYPE OF INSURANCE   POLICY NUMBER   POLICY EFF (MM/DD/YYYY)   POLICY EXP (MM/DD/YYYY)', 'COMMERCIAL GENERAL LIABILITY   GL-77812   07/28/2026   07/28/2027', 'AUTOMOBILE LIABILITY   CA-1123   03/01/2026   03/01/2027'],
  { documentType: 'Insurance COI', expirationDate: '2027-03-01', issueDate: '2026-03-01' });
check('month names', ['Shelby County Health Department', 'Food Establishment Permit', 'Issued: March 3, 2026', 'Valid through March 31, 2027'], { issueDate: '2026-03-03', expirationDate: '2027-03-31', documentType: 'Health Permit' });
check('ext tag', ['ACME FIRE EQUIPMENT', 'Fire Extinguisher Service', 'Serviced 2/28/2026', 'Next service due 02/2027'], { documentType: 'Fire Tag', issueDate: '2026-02-28', expirationDate: '2027-02-28' });
check('no labels', ['City of Pelham', 'Business License', 'Iron Lantern Foods LLC', '01/01/2026', '12/31/2026'], { documentType: 'Business License', issueDate: '2026-01-01', expirationDate: '2026-12-31' });
check('range', ['Commissary Use Agreement', 'Term: 02/26/2026 - 02/26/2027'], { documentType: 'Commissary Agreement', issueDate: '2026-02-26', expirationDate: '2027-02-26' });
check('ocr slips', ['Health Permit', 'Expires: O6/3O/2O27'], { expirationDate: '2027-06-30' });
check('plate', ['Permit', 'Plate 85EV219', 'exp 1-15-27'], { truckId: 'truck_2', expirationDate: '2027-01-15' });
check('inspection report', ['Food Establishment Inspection Report', 'Date of Inspection: 11/20/2026', 'Score: 96'], { documentType: 'Inspection Report', issueDate: '2026-11-20', expirationDate: undefined });
check('dob ignored', ['Food Handler Certificate', 'Name: Morgan Reed  DOB: 04/02/1990', 'Issued 5 Jan 2026  Expires 5 Jan 2029'], { documentType: 'Certificate', issueDate: '2026-01-05', expirationDate: '2029-01-05' });
check('nothing', ['hello world'], { documentType: undefined, expirationDate: undefined });
check('label above with noise rows', ['MOBILE FOOD VENDOR PERMIT', 'Effective Date', 'S', '12/01/2026', 'E', 'Expiration Date', '12/13/2026'],
  { documentType: 'Permit', issueDate: '2026-12-01', expirationDate: '2026-12-13' });
check('fire certificate mentioning extinguishers', ['Hoover Fire Department', 'Mobile food unit fire inspection', 'CERTIFICATE OF FIRE INSPECTION', 'Inspected for hood suppression', 'and portable extinguishers.', 'Inspection Date   Expires', 'December 1, 2026   December 8, 2026'],
  { documentType: 'Certificate', issueDate: '2026-12-01', expirationDate: '2026-12-08' });
check('truck by name', ['Permit', 'Unit: Test Kitchen 1', 'exp 1-15-27'], { expirationDate: '2027-01-15' });
check('blank Hoover application is not an issued permit', ['City of Hoover', 'MOBILE FOOD VENDOR PERMIT APPLICATION', 'Jefferson County Department of Health permit required', 'Date 12/19/2026', 'FOR OFFICE USE ONLY'], { documentType: 'Other', isApplicationForm: true, issueDate: undefined, expirationDate: undefined, number: undefined });
check('issued permit mentions application instructions only in fine print', ['City of Hoover', 'MOBILE FOOD VENDOR PERMIT', 'Permit No: 2026-12345', 'Issued: 12/19/2026', 'Expires: 12/19/2027', 'This permit is not transferable', 'Application must be filed for renewals'], { documentType: 'Permit', isApplicationForm: undefined, expirationDate: '2027-12-19' });
console.log(fails ? `${fails} FAILED` : 'all passed');
process.exit(fails ? 1 : 0);
