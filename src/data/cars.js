// Names of the ACC car models by their number.
const names = {
  0: 'Porsche 991 GT3 R', 1: 'Mercedes-AMG GT3', 2: 'Ferrari 488 GT3', 3: 'Audi R8 LMS', 4: 'Lamborghini Huracan GT3',
  5: 'McLaren 650S GT3', 6: 'Nissan GT-R Nismo GT3', 7: 'BMW M6 GT3', 8: 'Bentley Continental GT3',
  10: 'Nissan GT-R Nismo GT3', 11: 'Bentley Continental GT3', 12: 'Aston Martin V12 Vantage GT3',
  13: 'Lamborghini Gallardo R-EX', 14: 'Jaguar G3', 15: 'Lexus RC F GT3', 16: 'Lamborghini Huracan Evo', 17: 'Honda NSX GT3',
  19: 'Audi R8 LMS Evo', 20: 'AMR V8 Vantage', 21: 'Honda NSX Evo', 22: 'McLaren 720S GT3', 23: 'Porsche 911II GT3 R',
  24: 'Ferrari 488 GT3 Evo', 25: 'Mercedes-AMG GT3', 30: 'BMW M4 GT3', 31: 'Audi R8 LMS GT3 evo II',
  32: 'Ferrari 296 GT3', 33: 'Lamborghini Huracan Evo2', 34: 'Porsche 992 GT3 R', 35: 'McLaren 720S GT3 Evo',
  36: 'Ford Mustang GT3', 80: 'Car model 80',
};

/** The name, or undefined for a model that is not in the list. */
export const knownCar = model => names[model];
/** A name for every model; a model that is not in the list is shown by its number. */
export const carName = model => model == null ? null : names[model] || 'ACC #' + model;
