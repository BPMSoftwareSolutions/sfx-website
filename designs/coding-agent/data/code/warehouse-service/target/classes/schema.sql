CREATE TABLE IF NOT EXISTS stock (
    sku            VARCHAR(9)  PRIMARY KEY,
    status         VARCHAR(16) NOT NULL,
    on_hand        INT         NOT NULL,
    reserved       INT         NOT NULL,
    daily_demand   INT         NOT NULL,
    lead_time_days INT         NOT NULL,
    case_pack      INT         NOT NULL
);

CREATE TABLE IF NOT EXISTS price_list (
    sku        VARCHAR(9) PRIMARY KEY,
    unit_cents BIGINT     NOT NULL,
    tax_bp     INT        NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
    order_ref   VARCHAR(40)    PRIMARY KEY,
    customer_id VARCHAR(40)    NOT NULL,
    sku         VARCHAR(9)     NOT NULL,
    quantity    INT            NOT NULL,
    total       DECIMAL(12, 2) NOT NULL
);
