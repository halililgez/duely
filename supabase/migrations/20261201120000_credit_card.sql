-- Faz 4: kredi kartı borç türü (tek ödemeli borçlar 1 taksitli kaydedilir)
alter type public.debt_type add value if not exists 'credit_card' after 'bank_loan';
