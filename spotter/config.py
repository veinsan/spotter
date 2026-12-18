"""Constants of the teacher and the multi-person pipeline. Source: handoff.md and the KOICA notebook Settings cell."""

BEHAVIORS = (
    "Checking_Smartwatch", "Looking_Around", "Thinking", "Writing_Answers",  # normal
    "Looking_Under_the_Desk", "Reading_Hidden_Notes", "Repeated_Peeking", "Using_Smartwatch",  # cheat
)
CLASSES = BEHAVIORS + ("Neutral",)
CHEAT_IDX = (4, 5, 6, 7)
NORMAL_IDX = (0, 1, 2, 3, 8)

THRESHOLD = 0.32  # chosen on validation data of the multi-person runs, never on test data
FPS = 30  # frames per second the teacher expects
TEACHER_FRAMES = tuple(range(0, FPS, 3))  # frames 0, 3, ..., 27

TEACHER_REPO = "facebook/vjepa2-vitl-fpc16-256-ssv2"
TEACHER_REVISION = "4aa02df83918538fc21cfaf576382fa20e489a80"
TEACHER_TOP_BLOCKS = 8
STREAMS = {"body": 192, "hands": 256, "head": 192}  # crop side in px, in classifier input order

KP_CONF = 0.3
BODY_SCALE = 1.3  # longest side of the union box x 1.3
HAND_SCALE, HAND_MIN = 1.3, 0.55
HEAD_SCALE, HEAD_MIN = 1.6, 0.40
MIN_SIDE = 64
GRAY = 128

POSE_WEIGHTS = "yolo26m-pose.pt"
POSE_CONF = 0.25
TILE_OVERLAP = 0.2
TRACK_IOU = 0.3
TRACK_MAX_LOST_S = 2
MIN_FRAMES_PER_SECOND = 10
SMALL_PERSON_PX = 48

YOWO_FRAMES = 16
YOWO_STRIDE = 32
ROUTE_MIN_HEIGHT = 96  # hybrid route: persons at least this tall go to the teacher

HYST_ON_S = 2  # seconds above the threshold before a track turns flagged
HYST_OFF_S = 3  # seconds below the threshold before it turns back to normal
