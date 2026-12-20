export default function handler(req, res) {
  res.status(200).json({
    ok: true,
    service: "vashu-car-carrier",
    time: new Date().toISOString()
  });
}
