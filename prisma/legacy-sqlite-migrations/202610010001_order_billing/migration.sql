ALTER TABLE Booking ADD COLUMN invoiceRequested BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE Booking ADD COLUMN billingDetails TEXT NOT NULL DEFAULT '{}';
UPDATE Booking SET
 invoiceRequested = (SELECT invoiceRequested FROM Society WHERE Society.id = Booking.societyId),
 billingDetails = (SELECT json_object('legalName', legalName, 'vatNumber', vatNumber, 'address', address, 'sdi', sdi, 'pec', pec, 'email', email) FROM Society WHERE Society.id = Booking.societyId);
