/**
 * codegen.js — ROS 2 (Python) ve Arduino/STM32 (C++) Kod Çıktısı Üreticisi
 *
 * Aktif moda ve seçili kontrol algoritmasına (PID, Pure Pursuit veya Stanley) göre
 * anlık parametrelerle doğrudan kullanılabilecek temiz, Türkçe yorumlu kod üretir.
 */

window.PIDSim = window.PIDSim || {};

(function (ns) {
  "use strict";

  function generatePythonRos2Code(params) {
    if (params.mode === "lateral" && params.lateralAlgo === "pure_pursuit") {
      return _generatePurePursuitPython(params);
    }
    if (params.mode === "lateral" && params.lateralAlgo === "stanley") {
      return _generateStanleyPython(params);
    }
    return _generatePidPython(params);
  }

  function generateCppCode(params) {
    if (params.mode === "lateral" && params.lateralAlgo === "pure_pursuit") {
      return _generatePurePursuitCpp(params);
    }
    if (params.mode === "lateral" && params.lateralAlgo === "stanley") {
      return _generateStanleyCpp(params);
    }
    return _generatePidCpp(params);
  }

  function _generatePurePursuitPython(params) {
    const pp = params.purePursuit;
    return `#!/usr/bin/env python3
"""
ROS 2 Pure Pursuit Yanal Kontrol Düğümü (rclpy)
Simülatörden aktarılan güncel parametrelerle doğrudan kullanıma hazırdır.
"""

import math
import rclpy
from rclpy.node import Node
from std_msgs.msg import Float64


def wrap_angle(angle: float) -> float:
    """Açıyı [-pi, pi] aralığına indirger."""
    return math.atan2(math.sin(angle), math.cos(angle))


def compute_pure_pursuit_steering(
    rear_x: float,
    rear_y: float,
    yaw: float,
    target_x: float,
    target_y: float,
    speed: float,
    wheelbase: float = ${params.wheelbase.toFixed(2)},
    fixed_ld: float = ${pp.lookaheadDistance.toFixed(2)},
    dynamic_ld: bool = ${pp.dynamicLookahead ? "True" : "False"},
    k_dd: float = ${pp.kdd.toFixed(2)},
    l_min: float = ${pp.minLookahead.toFixed(2)},
    max_steer_rad: float = ${params.maxSteer.toFixed(4)},
) -> float:
    """Arka aks ile Lookahead hedef noktası arasındaki eğrilikten direksiyon açısını hesaplar."""
    ld = max(1.0, min(15.0, k_dd * speed + l_min)) if dynamic_ld else fixed_ld
    dx = target_x - rear_x
    dy = target_y - rear_y
    actual_ld = max(0.5, math.hypot(dx, dy), ld * 0.25)

    # Hedef noktaya göre yönelim farkı (alpha)
    alpha = wrap_angle(math.atan2(dy, dx) - yaw)

    # Pure Pursuit direksiyon yasası: delta = atan(2 * L * sin(alpha) / Ld)
    raw_steer = math.atan2(2.0 * wheelbase * math.sin(alpha), actual_ld)
    return max(-max_steer_rad, min(max_steer_rad, raw_steer))


class PurePursuitNode(Node):
    def __init__(self) -> None:
        super().__init__("pure_pursuit_controller_node")
        self.wheelbase = ${params.wheelbase.toFixed(2)}
        self.fixed_ld = ${pp.lookaheadDistance.toFixed(2)}
        self.dynamic_ld = ${pp.dynamicLookahead ? "True" : "False"}
        self.k_dd = ${pp.kdd.toFixed(2)}
        self.l_min = ${pp.minLookahead.toFixed(2)}
        self.max_steer = ${params.maxSteer.toFixed(4)}  # ±${((params.maxSteer * 180) / Math.PI).toFixed(1)} derece

        self.pub_steer = self.create_publisher(Float64, "/control/steering_cmd", 10)
        self.timer = self.create_timer(0.02, self._control_loop)  # 50 Hz

    def _control_loop(self) -> None:
        # TODO: Odometry ve yol planlayıcıdan (rear_x, rear_y, yaw, target_x, target_y, speed) oku
        steer_cmd = compute_pure_pursuit_steering(
            rear_x=0.0, rear_y=0.0, yaw=0.0,
            target_x=self.fixed_ld, target_y=0.0, speed=${params.setpoint.toFixed(1)},
            wheelbase=self.wheelbase, fixed_ld=self.fixed_ld,
            dynamic_ld=self.dynamic_ld, k_dd=self.k_dd, l_min=self.l_min,
            max_steer_rad=self.max_steer,
        )
        msg = Float64()
        msg.data = float(steer_cmd)
        self.pub_steer.publish(msg)


def main(args=None) -> None:
    rclpy.init(args=args)
    node = PurePursuitNode()
    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    finally:
        node.destroy_node()
        rclpy.shutdown()


if __name__ == "__main__":
    main()
`;
  }

  function _generateStanleyPython(params) {
    const st = params.stanley;
    return `#!/usr/bin/env python3
"""
ROS 2 Stanley Yanal Kontrol Düğümü (rclpy)
Ön aks tabanlı Cross-Track Error + Heading Error denetleyicisi.
"""

import math
import rclpy
from rclpy.node import Node
from std_msgs.msg import Float64


def wrap_angle(angle: float) -> float:
    """Açıyı [-pi, pi] aralığına indirger."""
    return math.atan2(math.sin(angle), math.cos(angle))


def compute_stanley_steering(
    heading_error: float,
    front_axle_cte: float,
    speed: float,
    k_gain: float = ${st.gain.toFixed(2)},
    k_soft: float = ${st.softening.toFixed(2)},
    max_steer_rad: float = ${params.maxSteer.toFixed(4)},
) -> float:
    """
    Stanley direksiyon yasası:
      delta = psi_e + atan2(k * e_fa, v + k_s)
    """
    psi_e = wrap_angle(heading_error)
    cte_term = math.atan2(k_gain * front_axle_cte, max(0.05, speed + k_soft))
    raw_steer = psi_e + cte_term
    return max(-max_steer_rad, min(max_steer_rad, raw_steer))


class StanleyControllerNode(Node):
    def __init__(self) -> None:
        super().__init__("stanley_controller_node")
        self.k_gain = ${st.gain.toFixed(2)}
        self.k_soft = ${st.softening.toFixed(2)}
        self.max_steer = ${params.maxSteer.toFixed(4)}  # ±${((params.maxSteer * 180) / Math.PI).toFixed(1)} derece

        self.pub_steer = self.create_publisher(Float64, "/control/steering_cmd", 10)
        self.timer = self.create_timer(0.02, self._control_loop)  # 50 Hz

    def _control_loop(self) -> None:
        # TODO: Ön aks en yakın yol noktasından (heading_error, front_axle_cte, speed) hesapla
        steer_cmd = compute_stanley_steering(
            heading_error=0.0,
            front_axle_cte=0.0,
            speed=${params.setpoint.toFixed(1)},
            k_gain=self.k_gain,
            k_soft=self.k_soft,
            max_steer_rad=self.max_steer,
        )
        msg = Float64()
        msg.data = float(steer_cmd)
        self.pub_steer.publish(msg)


def main(args=None) -> None:
    rclpy.init(args=args)
    node = StanleyControllerNode()
    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    finally:
        node.destroy_node()
        rclpy.shutdown()


if __name__ == "__main__":
    main()
`;
  }

  function _generatePurePursuitCpp(params) {
    const pp = params.purePursuit;
    return `// ============================================================================
// Pure Pursuit Yanal Kontrolcüsü — Arduino / STM32 (C++)
// Simülatör Çıktısı | Dingil Mesafesi: ${params.wheelbase.toFixed(2)} m
// ============================================================================
#include <algorithm>
#include <cmath>

constexpr float WHEELBASE  = ${params.wheelbase.toFixed(3)}f;
constexpr float FIXED_LD   = ${pp.lookaheadDistance.toFixed(3)}f;
constexpr bool  DYNAMIC_LD = ${pp.dynamicLookahead ? "true" : "false"};
constexpr float K_DD       = ${pp.kdd.toFixed(3)}f;
constexpr float L_MIN      = ${pp.minLookahead.toFixed(3)}f;
constexpr float MAX_STEER  = ${params.maxSteer.toFixed(4)}f; // rad

inline float wrapAngle(float a) {
  return std::atan2(std::sin(a), std::cos(a));
}

float computePurePursuit(float rearX, float rearY, float yaw,
                         float targetX, float targetY, float speed) {
  const float ld = DYNAMIC_LD ? std::clamp(K_DD * speed + L_MIN, 1.0f, 15.0f) : FIXED_LD;
  const float dx = targetX - rearX;
  const float dy = targetY - rearY;
  const float actualLd = std::max(0.5f, std::hypot(dx, dy));
  const float alpha = wrapAngle(std::atan2(dy, dx) - yaw);
  const float steer = std::atan2(2.0f * WHEELBASE * std::sin(alpha), std::max(actualLd, ld * 0.25f));
  return std::clamp(steer, -MAX_STEER, MAX_STEER);
}
`;
  }

  function _generateStanleyCpp(params) {
    const st = params.stanley;
    return `// ============================================================================
// Stanley Yanal Kontrolcüsü — Arduino / STM32 (C++)
// Ön Aks Tabanlı Cross-Track + Heading Hatası Kontrolü
// ============================================================================
#include <algorithm>
#include <cmath>

constexpr float STANLEY_K  = ${st.gain.toFixed(3)}f;
constexpr float STANLEY_KS = ${st.softening.toFixed(3)}f;
constexpr float MAX_STEER  = ${params.maxSteer.toFixed(4)}f; // rad

inline float wrapAngle(float a) {
  return std::atan2(std::sin(a), std::cos(a));
}

float computeStanley(float headingError, float frontAxleCte, float speed) {
  const float psiE = wrapAngle(headingError);
  const float cteTerm = std::atan2(STANLEY_K * frontAxleCte, std::max(0.05f, speed + STANLEY_KS));
  return std::clamp(psiE + cteTerm, -MAX_STEER, MAX_STEER);
}
`;
  }

  function _generatePidCpp(params) {
    const modeLabel =
      params.mode === "longitudinal"
        ? "Hız Sabitleme (Longitudinal Control)"
        : "Şerit Takibi (Lateral Steering Control)";
    const unit = params.mode === "longitudinal" ? "N (kuvvet)" : "rad (direksiyon)";

    return `// ============================================================================
// PID Denetleyici — Arduino / STM32 (C++)
// Mod: ${modeLabel}
// ============================================================================
#include <algorithm>

class PIDController {
public:
  PIDController(float kp, float ki, float kd, float outMin, float outMax, bool antiWindup = true)
      : kp_(kp), ki_(ki), kd_(kd), outMin_(outMin), outMax_(outMax), antiWindup_(antiWindup) {}

  float compute(float setpoint, float measured, float dt) {
    const float error = setpoint - measured;
    const float pTerm = kp_ * error;
    const float dTerm = (!firstRun_ && dt > 0.0f) ? kd_ * (error - prevError_) / dt : 0.0f;
    firstRun_ = false;
    prevError_ = error;

    const float candI = integral_ + error * dt;
    const float rawOut = pTerm + (ki_ * candI) + dTerm;
    if (!antiWindup_ || !((rawOut > outMax_ && error > 0.0f) || (rawOut < outMin_ && error < 0.0f))) {
      integral_ = candI;
    }
    return std::clamp(pTerm + (ki_ * integral_) + dTerm, outMin_, outMax_);
  }

private:
  float kp_, ki_, kd_, outMin_, outMax_;
  bool antiWindup_;
  float integral_ = 0.0f, prevError_ = 0.0f;
  bool firstRun_ = true;
};

constexpr float KP = ${params.kp.toFixed(4)}f;
constexpr float KI = ${params.ki.toFixed(4)}f;
constexpr float KD = ${params.kd.toFixed(4)}f;
constexpr float OUT_MIN = ${params.outMin.toFixed(2)}f; // ${unit}
constexpr float OUT_MAX = ${params.outMax.toFixed(2)}f; // ${unit}

PIDController pid(KP, KI, KD, OUT_MIN, OUT_MAX, ${params.antiWindup ? "true" : "false"});
`;
  }

  function _generatePidPython(params) {
    const isLong = params.mode === "longitudinal";
    const nodeName = isLong ? "longitudinal_pid_node" : "lateral_pid_node";
    const subTopic = isLong ? "/vehicle/velocity" : "/perception/cross_track_error";
    const pubTopic = isLong ? "/control/throttle_force" : "/control/steering_cmd";

    return `#!/usr/bin/env python3
"""
ROS 2 PID Kontrol Düğümü (rclpy)
Mod: ${isLong ? "Hız Sabitleme (Longitudinal)" : "Şerit Takibi (Lateral PID)"}
"""

import rclpy
from rclpy.node import Node
from std_msgs.msg import Float64


class PIDControlNode(Node):
    def __init__(self) -> None:
        super().__init__("${nodeName}")
        self.kp = ${params.kp.toFixed(4)}
        self.ki = ${params.ki.toFixed(4)}
        self.kd = ${params.kd.toFixed(4)}
        self.out_min = ${params.outMin.toFixed(2)}
        self.out_max = ${params.outMax.toFixed(2)}
        self.anti_windup = ${params.antiWindup ? "True" : "False"}

        self.setpoint = ${isLong ? params.setpoint.toFixed(2) : "0.0"}
        self.integral = 0.0
        self.prev_error = None
        self.dt = 0.01

        self.measured = 0.0
        self.sub = self.create_subscription(Float64, "${subTopic}", self._sensor_cb, 10)
        self.pub = self.create_publisher(Float64, "${pubTopic}", 10)
        self.timer = self.create_timer(self.dt, self._control_step)

    def _sensor_cb(self, msg: Float64) -> None:
        self.measured = msg.data

    def _control_step(self) -> None:
        error = ${isLong ? "self.setpoint - self.measured" : "self.measured"}
        p_term = self.kp * error
        d_term = 0.0 if self.prev_error is None else self.kd * (error - self.prev_error) / self.dt
        self.prev_error = error

        cand_i = self.integral + error * self.dt
        raw_out = p_term + self.ki * cand_i + d_term
        if not self.anti_windup or not ((raw_out > self.out_max and error > 0.0) or (raw_out < self.out_min and error < 0.0)):
            self.integral = cand_i

        output = max(self.out_min, min(self.out_max, p_term + self.ki * self.integral + d_term))
        cmd = Float64()
        cmd.data = float(output)
        self.pub.publish(cmd)


def main(args=None) -> None:
    rclpy.init(args=args)
    node = PIDControlNode()
    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    finally:
        node.destroy_node()
        rclpy.shutdown()


if __name__ == "__main__":
    main()
`;
  }

  /**
   * ROS 2 sensor_msgs/LaserScan yayıncısı ve AEB/Kaçınma iskeleti (Python / rclpy)
   */
  function generateLaserScanRos2Code(params) {
    const l = params.lidar;
    const fovRad = (l.fovDeg * Math.PI) / 180;
    const angleMin = -fovRad / 2;
    const angleMax = fovRad / 2;
    const angleInc = l.numRays > 1 ? fovRad / (l.numRays - 1) : 0;

    return `#!/usr/bin/env python3
"""
ROS 2 2D LiDAR Yayıncı & Engel Güvenlik Düğümü (sensor_msgs/LaserScan)
Simülatördeki güncel FOV, menzil, çözünürlük ve AEB eşiğiyle üretilmiştir.
"""

import math
import random
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import LaserScan
from std_msgs.msg import Bool


class VirtualLidarNode(Node):
    def __init__(self) -> None:
        super().__init__("virtual_lidar_2d_node")

        # Simülatörden aktarılan 2D LiDAR parametreleri
        self.fov_rad = math.radians(${l.fovDeg.toFixed(1)})
        self.angle_min = ${angleMin.toFixed(5)}      # rad (${(-l.fovDeg / 2).toFixed(1)}°)
        self.angle_max = ${angleMax.toFixed(5)}      # rad (+${(l.fovDeg / 2).toFixed(1)}°)
        self.num_rays = ${Math.round(l.numRays)}
        self.angle_increment = ${angleInc.toFixed(6)}
        self.range_min = 0.15
        self.range_max = ${l.maxRange.toFixed(2)}
        self.noise_std = ${l.noiseStd.toFixed(3)}    # m (Gaussian sensör gürültüsü)
        self.aeb_distance = ${params.aebDistance.toFixed(2)}  # m (kritik fren eşiği)

        self.pub_scan = self.create_publisher(LaserScan, "/scan", 10)
        self.pub_aeb = self.create_publisher(Bool, "/safety/aeb_active", 10)
        self.timer = self.create_timer(0.05, self._publish_scan)  # 20 Hz

    def _publish_scan(self) -> None:
        msg = LaserScan()
        msg.header.stamp = self.get_clock().now().to_msg()
        msg.header.frame_id = "lidar_front_bumper"

        msg.angle_min = self.angle_min
        msg.angle_max = self.angle_max
        msg.angle_increment = self.angle_increment
        msg.time_increment = 0.0
        msg.scan_time = 0.05
        msg.range_min = self.range_min
        msg.range_max = self.range_max

        # Örnek tarama dizisi (gerçek sistemde ray-cast / donanım verisiyle doldurulur)
        ranges = []
        aeb_triggered = False
        for i in range(self.num_rays):
            angle = self.angle_min + i * self.angle_increment
            # Varsayılan: boş alan (inf), engele çarparsa gürültülü mesafe eklenir
            dist = float("inf")
            if dist < self.range_max and self.noise_std > 0.0:
                dist = max(self.range_min, min(self.range_max, dist + random.gauss(0.0, self.noise_std)))

            # Ön koridor (|açı| <= 25°) kritik AEB kontrolü
            if abs(angle) <= math.radians(25.0) and dist <= self.aeb_distance:
                aeb_triggered = True
            ranges.append(float(dist))

        msg.ranges = ranges
        self.pub_scan.publish(msg)

        aeb_msg = Bool()
        aeb_msg.data = aeb_triggered
        self.pub_aeb.publish(aeb_msg)


def main(args=None) -> None:
    rclpy.init(args=args)
    node = VirtualLidarNode()
    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    finally:
        node.destroy_node()
        rclpy.shutdown()


if __name__ == "__main__":
    main()
`;
  }

  /**
   * CAN-Bus / SocketCAN (python-can) 0x101 okuma ve 0x201 kontrol komutu yazma örneği
   */
  function generateCanBusPythonCode(params) {
    return `#!/usr/bin/env python3
"""
Yarışma Aracı CAN-Bus (SocketCAN / PCAN) İstemcisi — python-can
Simülatörün .dbc şeması ile 100% uyumludur:
  - RX 0x101 VEHICLE_FEEDBACK    (speed, steer_deg, cte, flags, alive, xor)
  - TX 0x201 AUTONOMOUS_CTRL_CMD (target_speed, target_steer_deg, brake_pct, mode, flags, xor)
"""

import struct
import time
import can


def xor_checksum(data: bytes) -> int:
    cs = 0
    for b in data[:7]:
        cs ^= b
    return cs & 0xFF


def encode_ctrl_cmd_0x201(
    target_speed: float,
    target_steer_deg: float,
    brake_pct: int = 0,
    ctrl_mode: int = 4,
    enable: bool = True,
    estop: bool = False,
    alive: int = 0,
) -> bytes:
    """0x201 AUTONOMOUS_CTRL_CMD çerçevesini Little-Endian + XOR Checksum ile paketler."""
    v_raw = max(0, min(65535, int(round(target_speed * 100))))
    s_raw = max(-32768, min(32767, int(round(target_steer_deg * 100))))
    flags = (1 if enable else 0) | ((1 if estop else 0) << 1) | ((alive & 0x0F) << 4)
    body = struct.pack("<HhBBB", v_raw, s_raw, max(0, min(100, brake_pct)), ctrl_mode, flags)
    return body + bytes([xor_checksum(body)])


def decode_feedback_0x101(data: bytes) -> dict:
    """0x101 VEHICLE_FEEDBACK çerçevesini çözümler ve XOR doğrulamasını kontrol eder."""
    v_raw, s_raw, cte_raw, flags, cs = struct.unpack("<HhhBB", data[:8])
    return {
        "speed_ms": v_raw * 0.01,
        "steer_deg": s_raw * 0.01,
        "cte_m": cte_raw * 0.001,
        "aeb": bool(flags & 0x01),
        "estop": bool(flags & 0x04),
        "alive": (flags >> 4) & 0x0F,
        "checksum_ok": cs == xor_checksum(data),
    }


def main() -> None:
    # Linux / WSL için interface="socketcan", channel="vcan0" (veya "can0")
    # Windows PCAN için interface="pcan", channel="PCAN_USBBUS1"
    bus = can.interface.Bus(interface="socketcan", channel="vcan0", bitrate=500000)
    alive = 0
    try:
        while True:
            msg = bus.recv(timeout=0.02)
            if msg and msg.arbitration_id == 0x101 and len(msg.data) == 8:
                fb = decode_feedback_0x101(bytes(msg.data))
                if fb["checksum_ok"]:
                    # Örnek kontrol çıkışı (0x201)
                    payload = encode_ctrl_cmd_0x201(
                        target_speed=${params.setpoint.toFixed(1)},
                        target_steer_deg=0.0,
                        alive=alive,
                    )
                    alive = (alive + 1) & 0x0F
                    bus.send(can.Message(arbitration_id=0x201, data=payload, is_extended_id=False))
            time.sleep(0.01)
    except KeyboardInterrupt:
        pass
    finally:
        bus.shutdown()


if __name__ == "__main__":
    main()
`;
  }

  ns.generateCppCode = generateCppCode;
  ns.generatePythonRos2Code = generatePythonRos2Code;
  ns.generateLaserScanRos2Code = generateLaserScanRos2Code;
  ns.generateCanBusPythonCode = generateCanBusPythonCode;
})(window.PIDSim);
