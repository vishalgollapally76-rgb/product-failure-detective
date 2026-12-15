CREATE SEQUENCE public.complaints_ref_seq START 1001;
CREATE SEQUENCE public.investigations_ref_seq START 101;

CREATE TABLE public.complaints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE DEFAULT ('CMP-' || nextval('public.complaints_ref_seq')),
  customer_name text NOT NULL CHECK (char_length(customer_name) BETWEEN 2 AND 100),
  product_name text NOT NULL CHECK (char_length(product_name) BETWEEN 2 AND 100),
  batch_id text NOT NULL CHECK (char_length(batch_id) BETWEEN 2 AND 40),
  category text NOT NULL CHECK (char_length(category) BETWEEN 2 AND 60),
  description text NOT NULL CHECK (char_length(description) BETWEEN 10 AND 2000),
  submitted_on date NOT NULL DEFAULT current_date,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX complaints_submitted_on_idx ON public.complaints (submitted_on DESC, id);
CREATE INDEX complaints_product_category_idx ON public.complaints (product_name, category);
CREATE INDEX complaints_batch_idx ON public.complaints (batch_id);

CREATE TABLE public.investigations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE DEFAULT ('INV-' || nextval('public.investigations_ref_seq')),
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 160),
  product_name text NOT NULL,
  category text NOT NULL,
  batch_ids text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','resolved','closed')),
  verification text NOT NULL DEFAULT 'unverified' CHECK (verification IN ('unverified','confirmed_defect','not_a_defect')),
  solution text NOT NULL DEFAULT '' CHECK (char_length(solution) <= 4000),
  outcome text NOT NULL DEFAULT '' CHECK (char_length(outcome) <= 4000),
  opened_by uuid,
  opened_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz
);
CREATE INDEX investigations_pattern_idx ON public.investigations (product_name, category);
CREATE INDEX investigations_opened_at_idx ON public.investigations (opened_at DESC);

CREATE TABLE public.investigation_findings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  investigation_id uuid NOT NULL REFERENCES public.investigations(id) ON DELETE CASCADE,
  note text NOT NULL CHECK (char_length(note) BETWEEN 3 AND 4000),
  author_name text NOT NULL DEFAULT 'Team member',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX investigation_findings_inv_idx ON public.investigation_findings (investigation_id, created_at DESC);

GRANT SELECT, INSERT ON public.complaints TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.investigations TO authenticated;
GRANT SELECT, INSERT ON public.investigation_findings TO authenticated;
GRANT ALL ON public.complaints, public.investigations, public.investigation_findings TO service_role;
GRANT USAGE ON SEQUENCE public.complaints_ref_seq, public.investigations_ref_seq TO authenticated, service_role;

ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.investigations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.investigation_findings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Signed-in users read complaints" ON public.complaints FOR SELECT TO authenticated USING (true);
CREATE POLICY "Signed-in users add complaints" ON public.complaints FOR INSERT TO authenticated WITH CHECK (created_by = (select auth.uid()));
CREATE POLICY "Signed-in users read investigations" ON public.investigations FOR SELECT TO authenticated USING (true);
CREATE POLICY "Signed-in users open investigations" ON public.investigations FOR INSERT TO authenticated WITH CHECK (opened_by = (select auth.uid()));
CREATE POLICY "Signed-in users update investigations" ON public.investigations FOR UPDATE TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Signed-in users read findings" ON public.investigation_findings FOR SELECT TO authenticated USING (true);
CREATE POLICY "Signed-in users add findings" ON public.investigation_findings FOR INSERT TO authenticated WITH CHECK (created_by = (select auth.uid()));

INSERT INTO public.complaints (customer_name, product_name, batch_id, category, description, submitted_on) VALUES
('Ananya Reddy','PureMist Humidifier H3','PM-2607-D','Leakage','Water leaks from the base of the tank after about an hour of use and pools on the table.','2026-07-14'),
('Rohit Sharma','PureMist Humidifier H3','PM-2607-D','Leakage','Tank seal does not sit properly and water leaks from the base overnight.','2026-07-29'),
('Meera Iyer','PureMist Humidifier H3','PM-2607-D','Leakage','Found a puddle under the humidifier every morning, water is leaking from the bottom of the tank.','2026-08-11'),
('Farhan Qureshi','PureMist Humidifier H3','PM-2607-D','Leakage','The tank leaks water from the base seal whenever it is filled above half.','2026-08-27'),
('Lakshmi Narayanan','PureMist Humidifier H3','PM-2607-D','Leakage','Water leaking from the bottom, the rubber seal on the tank looks misaligned.','2026-09-09'),
('Daniel Thomas','PureMist Humidifier H3','PM-2609-A','Leakage','Small drip from the tank cap when carrying the unit, base stays dry.','2026-10-21'),
('Priya Menon','AeroBrew Coffee Maker X2','AB-2607-A','Electrical fault','Machine switched off mid-brew once and the power light blinked, has worked since.','2026-08-03'),
('Vikram Rao','AeroBrew Coffee Maker X2','AB-2609-C','Electrical fault','Coffee maker powers on but stops heating the water after two weeks of use.','2026-10-06'),
('Sneha Kulkarni','AeroBrew Coffee Maker X2','AB-2609-C','Electrical fault','The water does not heat any more, the machine powers on and pumps cold water.','2026-10-19'),
('Arjun Nair','AeroBrew Coffee Maker X2','AB-2609-C','Electrical fault','Stopped heating after a few weeks, the pump runs but the coffee comes out cold.','2026-11-02'),
('Kavya Deshmukh','AeroBrew Coffee Maker X2','AB-2609-C','Electrical fault','Heating element seems dead, machine powers on but water stays cold.','2026-11-13'),
('Imran Sheikh','AeroBrew Coffee Maker X2','AB-2609-C','Electrical fault','Unit stops heating halfway through the brew cycle and the power light flickers.','2026-11-27'),
('Ananya Reddy','AeroBrew Coffee Maker X2','AB-2609-C','Electrical fault','After three weeks the coffee maker no longer heats water, only cold water comes out.','2026-12-08'),
('Nikhil Joshi','AeroBrew Coffee Maker X2','AB-2607-A','Leakage','Drip tray overflows and water leaks under the machine after each brew.','2026-09-15'),
('Pooja Agarwal','AeroBrew Coffee Maker X2','AB-2609-C','Leakage','Water leaks from the back of the reservoir when it is filled to the max line.','2026-11-20'),
('Suresh Patil','VoltEdge Power Bank 20K','VE-2608-B','Overheating','Power bank felt warm while fast charging a laptop, cooled down after unplugging.','2026-09-22'),
('Aditi Verma','VoltEdge Power Bank 20K','VE-2610-A','Overheating','Power bank gets very hot while charging my phone, too hot to hold after twenty minutes.','2026-11-04'),
('Karthik Subramanian','VoltEdge Power Bank 20K','VE-2610-A','Overheating','The case becomes extremely hot while charging and there is a faint burning smell.','2026-11-11'),
('Neha Gupta','VoltEdge Power Bank 20K','VE-2610-A','Overheating','Gets too hot to hold while charging a phone, the plastic case near the port has warped slightly.','2026-11-18'),
('Rahul Bose','VoltEdge Power Bank 20K','VE-2610-A','Overheating','Power bank overheats while charging itself from the wall, very hot near the USB-C port.','2026-11-26'),
('Divya Pillai','VoltEdge Power Bank 20K','VE-2610-A','Overheating','Very hot to touch while charging my phone and it shut itself off twice.','2026-12-03'),
('Sandeep Chowdhury','VoltEdge Power Bank 20K','VE-2610-A','Overheating','Overheats within minutes of charging, hot near the port with a burning smell.','2026-12-10'),
('Tanvi Shah','VoltEdge Power Bank 20K','VE-2608-B','Battery / charging','Only charges my phone once from full instead of the advertised four times.','2026-10-12'),
('Rohit Sharma','VoltEdge Power Bank 20K','VE-2610-A','Battery / charging','Indicator shows full but the power bank drains to empty after one partial phone charge.','2026-12-01'),
('Manoj Kumar','GlideVac Robot Vacuum S5','GV-2608-A','Battery / charging','Vacuum does not return to the dock and the battery dies in the middle of the room.','2026-09-05'),
('Shreya Banerjee','GlideVac Robot Vacuum S5','GV-2608-A','Battery / charging','Battery lasts only twenty minutes instead of ninety and it fails to dock for charging.','2026-09-28'),
('Harish Goud','GlideVac Robot Vacuum S5','GV-2608-A','Battery / charging','Sits on the dock but the battery does not charge, charging light keeps blinking red.','2026-10-17'),
('Ritika Malhotra','GlideVac Robot Vacuum S5','GV-2610-B','Battery / charging','Battery does not charge on the dock, the charging light blinks red and the vacuum stays dead.','2026-11-08'),
('Joseph Mathew','GlideVac Robot Vacuum S5','GV-2610-B','Battery / charging','Battery drains in twenty minutes and the vacuum fails to return to the dock.','2026-11-23'),
('Swati Mishra','GlideVac Robot Vacuum S5','GV-2610-B','Battery / charging','Vacuum stops mid-clean with a dead battery even after charging on the dock overnight.','2026-12-06'),
('Abhishek Sinha','GlideVac Robot Vacuum S5','GV-2610-B','Software / firmware','App loses the saved floor map after every firmware update.','2026-11-15'),
('Meera Iyer','GlideVac Robot Vacuum S5','GV-2608-A','Software / firmware','Scheduled cleaning starts at the wrong time since the last app update.','2026-10-30'),
('Gaurav Tiwari','LumaDesk LED Lamp','LD-2609-B','Electrical fault','Lamp flickers at the lowest brightness setting and buzzes quietly.','2026-10-09'),
('Nandini Rao','LumaDesk LED Lamp','LD-2609-B','Electrical fault','Light flickers constantly when dimmed to the lowest brightness.','2026-10-27'),
('Yusuf Ali','LumaDesk LED Lamp','LD-2609-B','Electrical fault','Flickers at low brightness and the touch dimmer stops responding at times.','2026-11-16'),
('Bhavana Shetty','LumaDesk LED Lamp','LD-2609-B','Electrical fault','The lamp flickers and buzzes whenever brightness is set below half.','2026-12-04'),
('Ashok Menon','SwiftBlend Blender Pro','SB-2610-C','Mechanical failure','Blade assembly makes a grinding noise and wobbles at high speed.','2026-11-10'),
('Trisha Kapoor','SwiftBlend Blender Pro','SB-2610-C','Mechanical failure','Jar does not lock onto the base properly and the motor will not start.','2026-12-02'),
('Vivek Saxena','SwiftBlend Blender Pro','SB-2610-C','Packaging / cosmetic','Arrived with a cracked lid, the box had no padding around the jar.','2026-11-19'),
('Deepa Krishnan','SwiftBlend Blender Pro','SB-2610-C','Packaging / cosmetic','Scratches on the jar and a dented base straight out of the box.','2026-12-09');

INSERT INTO public.investigations (id, title, product_name, category, batch_ids, status, verification, solution, outcome, opened_at, updated_at, closed_at) VALUES
('11111111-1111-4111-8111-111111111111','Tank base leakage on PureMist Humidifier H3','PureMist Humidifier H3','Leakage','{PM-2607-D}','resolved','confirmed_defect','Supplier replaced the base gasket with a thicker moulded seal from batch PM-2609 onwards. Affected PM-2607-D customers were offered a replacement tank.','Leak complaints for the tank base stopped after the gasket change. One later report on PM-2609-A concerns the cap, not the base.','2026-08-13 09:30:00+00','2026-10-02 11:00:00+00','2026-10-02 11:00:00+00'),
('22222222-2222-4222-8222-222222222222','Overheating reports on VoltEdge Power Bank 20K','VoltEdge Power Bank 20K','Overheating','{VE-2610-A}','in_progress','unverified','','','2026-11-19 10:15:00+00','2026-12-04 14:20:00+00',NULL);

INSERT INTO public.investigation_findings (investigation_id, note, author_name, created_at) VALUES
('11111111-1111-4111-8111-111111111111','Inspected three returned units from PM-2607-D. Base gasket is 0.4 mm thinner than specification on all three.','Quality team','2026-08-20 08:45:00+00'),
('11111111-1111-4111-8111-111111111111','Supplier confirmed a tooling change on the gasket mould during the PM-2607 production run.','Quality team','2026-09-03 13:10:00+00'),
('22222222-2222-4222-8222-222222222222','Requested return of four affected units from VE-2610-A for thermal testing. Cause not yet established.','Quality team','2026-11-21 09:00:00+00'),
('22222222-2222-4222-8222-222222222222','First two returned units reached 58°C at the USB-C port under a 20 W load. Awaiting comparison with VE-2608-B units before drawing conclusions.','Quality team','2026-12-04 14:20:00+00');