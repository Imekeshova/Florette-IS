"""Florette IS: demo login for the CRM promo story (README, step 7).

Run once:   python demo_setup.py

Gives the "Sleeping" customer Aslan Orazov (+77083262705, promo code BACK10-0001) the shop password demo1234,
so you can log in to the shop as this customer and use the personal promo code.
A customer can also do this alone: registering in the shop with an old phone number links the account
to that customer's order history and promo code.
"""
import os
import secrets
import sqlite3

import server

PHONE, PASSWORD = "+77083262705", "demo1234"


def main():
    if not os.path.exists(server.DB):
        print("No database yet. Start the server once (python server.py), then run this again.")
        return
    server.ensure_customer_schema()
    c = sqlite3.connect(server.DB)
    row = c.execute("SELECT customer_id, name FROM customers WHERE phone = ?", (PHONE,)).fetchone()
    if not row:
        print("Customer %s not found." % PHONE)
        return
    salt = secrets.token_hex(16)
    c.execute("UPDATE customers SET password_salt = ?, password_hash = ? WHERE customer_id = ?",
              (salt, server._password_digest(PASSWORD, salt), row[0]))
    c.commit()
    c.close()
    print("Done. Shop login: %s / %s (%s)" % (PHONE, PASSWORD, row[1]))


if __name__ == "__main__":
    main()
