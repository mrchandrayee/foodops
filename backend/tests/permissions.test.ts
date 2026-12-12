import test from "node:test";
import assert from "node:assert/strict";
import { canAccessArea } from "../src/auth/session.js";

test("owner and admin can read and write all workspace areas", () => {
  for (const role of ["owner","admin"]) {
    for (const area of ["inventory","pos","staff","finance","procurement","customers","foodSafety","gst","platforms","tax"]) {
      assert.equal(canAccessArea({role},area,false),true);
      assert.equal(canAccessArea({role},area,true),true);
    }
  }
});

test("manager access is restricted to operational areas", () => {
  assert.equal(canAccessArea({role:"manager"},"inventory",true),true);
  assert.equal(canAccessArea({role:"manager"},"finance",false),false);
});

test("accountant access is restricted to finance and compliance areas", () => {
  assert.equal(canAccessArea({role:"accountant"},"gst",true),true);
  assert.equal(canAccessArea({role:"accountant"},"inventory",false),false);
});

test("inventory manager cannot access POS or finance", () => {
  assert.equal(canAccessArea({role:"inventory_manager"},"inventory",true),true);
  assert.equal(canAccessArea({role:"inventory_manager"},"pos",false),false);
});

test("staff is limited to POS and food safety while viewer is read-only", () => {
  assert.equal(canAccessArea({role:"staff"},"pos",false),true);
  assert.equal(canAccessArea({role:"staff"},"pos",true),true);
  assert.equal(canAccessArea({role:"staff"},"inventory",false),false);
  assert.equal(canAccessArea({role:"viewer"},"finance",false),true);
  assert.equal(canAccessArea({role:"viewer"},"finance",true),false);
});
