-- ============================================================================
-- FR8Pulse Logistics Marketplace — Canonical MySQL 8.0 Reference Seed Data
-- ============================================================================
USE fr8_logistics;

INSERT INTO roles (name, slug, description, is_system) VALUES
('Super Admin', 'admin', 'Full platform administrative control', 1),
('Operations Manager', 'ops_manager', 'Dispatches, fleet verification, tracking & disputes', 1),
('Finance Admin', 'finance_admin', 'Payments, Razorpay reconciliation, settlements & refunds', 1),
('Customer', 'customer', 'Shipper / Business booking trucks and posting freight loads', 1),
('Transporter', 'transporter', 'Fleet owner / transport company bidding and assigning trucks', 1),
('Driver', 'driver', 'Field vehicle operator capturing GPS and e-POD', 1)
ON DUPLICATE KEY UPDATE name = VALUES(name);

INSERT INTO vehicle_types (code, name, category, length_ft, width_ft, height_ft, payload_min_tonnes, payload_max_tonnes, tyre_count, base_rate_per_km, minimum_charge, suitable_goods, image_key, sort_order) VALUES
('CONT_20FT', '20 Feet Container Truck', 'container', 20.00, 8.00, 8.00, 6.00, 10.00, 6, 36.00, 7500.00, '["FMCG","Retail","E-Commerce","Packaged Food"]', 'container_fleet_bay', 1),
('CONT_22FT', '22 Feet Container Truck', 'container', 22.00, 8.00, 8.00, 6.00, 10.00, 6, 39.00, 8200.00, '["Retail","Beverages","Apparel","Hardware"]', 'container_fleet_bay', 2),
('CONT_24FT', '24 Feet Container Truck', 'container', 24.00, 8.00, 8.00, 6.00, 14.00, 6, 42.00, 9200.00, '["Consumer Goods","Pharmaceuticals","Textiles"]', 'container_fleet_bay', 3),
('CONT_32FT_SXL', '32 Feet Single Axle (SXL) Container', 'container', 32.00, 8.00, 9.00, 7.00, 9.00, 6, 46.00, 11500.00, '["Electronics","Paper Products","White Goods","E-Commerce"]', 'hero_highway_truck', 4),
('CONT_32FT_MXL', '32 Feet Multi Axle (MXL) Container', 'container', 32.00, 8.00, 9.00, 15.00, 18.00, 10, 58.00, 14500.00, '["Heavy Electronics","Chemicals","FMCG","Industrial Retail"]', 'hero_highway_truck', 5),
('OPEN_19FT', '19 Feet Open Body Truck', 'open', 19.00, 7.50, 7.00, 6.00, 12.00, 6, 35.00, 7000.00, '["Palletized Cargo","Construction Supplies","Machinery"]', 'open_body_heavy_truck', 6),
('OPEN_10_TYRE', '10 Tyre Open Body Lorry', 'open', 24.00, 7.50, 7.50, 12.00, 18.00, 10, 54.00, 13000.00, '["Steel","Cement","Heavy Construction","Industrial Bulk"]', 'open_body_heavy_truck', 7),
('OPEN_12_TYRE', '12 Tyre Heavy Open Truck', 'open', 24.00, 8.00, 8.00, 18.00, 21.00, 12, 62.00, 16500.00, '["Steel Coils","Agri Bulk","Minerals","Pipes"]', 'open_body_heavy_truck', 8),
('OPEN_14_TYRE', '14 Tyre Multi-Axle Open Truck', 'open', 26.00, 8.00, 8.00, 21.00, 25.00, 14, 70.00, 19500.00, '["Heavy Engineering","Tiles","Bulk Industrial"]', 'open_body_heavy_truck', 9),
('OPEN_16_TYRE', '16 Tyre Extra-Heavy Lorry', 'open', 28.00, 8.00, 8.00, 25.00, 31.00, 16, 82.00, 23500.00, '["Infrastructure Steel","Cement Clinker","Plant Equipment"]', 'open_body_heavy_truck', 10)
ON DUPLICATE KEY UPDATE name = VALUES(name);

INSERT INTO routes_catalog (origin_city, origin_state, origin_lat, origin_lng, destination_city, destination_state, destination_lat, destination_lng, distance_km, estimated_transit_hours, is_popular, demand_level, historical_trips_count) VALUES
('Bengaluru', 'Karnataka', 12.9715987, 77.5945627, 'Chennai', 'Tamil Nadu', 13.0826802, 80.2707184, 346.00, 9, 1, 'high', 1840),
('Delhi', 'Delhi', 28.6139391, 77.2090212, 'Jaipur', 'Rajasthan', 26.9124336, 75.7872709, 281.00, 7, 1, 'high', 1520),
('Mumbai', 'Maharashtra', 19.0759837, 72.8776559, 'Delhi', 'Delhi', 28.6139391, 77.2090212, 1414.00, 34, 1, 'peak', 2390),
('Pune', 'Maharashtra', 18.5204303, 73.8567437, 'Bengaluru', 'Karnataka', 12.9715987, 77.5945627, 842.00, 19, 1, 'high', 1410),
('Hyderabad', 'Telangana', 17.3850440, 78.4866710, 'Chennai', 'Tamil Nadu', 13.0826802, 80.2707184, 627.00, 14, 1, 'normal', 980),
('Ahmedabad', 'Gujarat', 23.0225050, 72.5713621, 'Mumbai', 'Maharashtra', 19.0759837, 72.8776559, 526.00, 12, 1, 'peak', 1760),
('Chennai', 'Tamil Nadu', 13.0826802, 80.2707184, 'Coimbatore', 'Tamil Nadu', 11.0168445, 76.9558321, 505.00, 11, 1, 'normal', 890),
('Kolkata', 'West Bengal', 22.5726460, 88.3638950, 'Delhi', 'Delhi', 28.6139391, 77.2090212, 1534.00, 38, 1, 'normal', 740)
ON DUPLICATE KEY UPDATE distance_km = VALUES(distance_km);

INSERT INTO system_settings (setting_key, setting_value, value_type, description) VALUES
('platform_commission_percent', '6.5', 'number', 'Default platform commission percentage on gross freight'),
('default_advance_percent', '90', 'number', 'Default advance payment percentage upon loading confirmation'),
('gst_freight_percent', '12', 'number', 'GST percentage applicable to GTA freight services'),
('return_load_discount_percent', '12', 'number', 'Discount incentive for matched return-load lanes'),
('auto_lr_on_loading', 'true', 'boolean', 'Automatically generate Lorry Receipt when driver confirms loading'),
('live_tracking_interval_seconds', '15', 'number', 'Driver GPS ping interval during active trip')
ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value);
