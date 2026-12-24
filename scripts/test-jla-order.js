const token = process.env.JLA_API_KEY || process.env.JLASTORE_API_KEY;
if (!token) throw new Error("Set JLA_API_KEY before running this script");

async function testRealItem() {
  const res = await fetch("https://api.jlastore.com/api/reseller/order", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      api_token: token,
      player_id: "99999999999",
      item_id: 602,
      reference: "TEST_REF_" + Date.now(),
      server_id: "1234"
    })
  });
  const data = await res.text();
  console.log("Status:", res.status);
  console.log("Data:", data);
}

testRealItem();

