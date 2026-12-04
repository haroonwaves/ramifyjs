const LEFT_TRACES = [
	'M 702 0 L 702 42 L 664 80 L 530 80 L 480 130 L 310 130 L 265 85 L 145 85',
	'M 585 80 L 545 40 L 420 40 L 390 10 L 240 10',
	'M 410 130 L 370 170 L 235 170 L 195 130 L 85 130',
	'M 640 164 L 540 164 L 480 224 L 330 224 L 270 284 L 145 284',
	'M 615 178 L 546 178 L 486 238 L 336 238 L 276 298 L 185 298',
	'M 590 192 L 552 192 L 492 252 L 385 252',
	'M 515 312 L 430 312 L 366 376 L 235 376 L 190 421 L 70 421',
	'M 315 376 L 275 336 L 175 336',
	'M 396 346 L 396 436 L 342 490 L 195 490',
	'M 672 456 L 604 456 L 540 520 L 415 520 L 370 565 L 245 565',
	'M 656 474 L 612 474 L 548 538 L 448 538 L 408 578 L 408 655',
	'M 484 538 L 484 612 L 448 648',
	'M 95 190 L 95 250 L 50 295 L 0 295',
	'M 125 421 L 125 516 L 75 566 L 75 645',
] as const;

const PULSE_TRACES = [
	{ d: LEFT_TRACES[0], duration: '6.5s', begin: '0.4s', mirrored: false, direction: 'out' },
	{ d: LEFT_TRACES[4], duration: '7.5s', begin: '2.1s', mirrored: false, direction: 'in' },
	{ d: LEFT_TRACES[6], duration: '6.8s', begin: '3.8s', mirrored: false, direction: 'out' },
	{ d: LEFT_TRACES[3], duration: '7.2s', begin: '1.2s', mirrored: true, direction: 'out' },
	{ d: LEFT_TRACES[9], duration: '8.0s', begin: '4.5s', mirrored: true, direction: 'in' },
] as const;

const LEFT_VIAS = [
	[145, 85],
	[240, 10],
	[85, 130],
	[145, 284],
	[185, 298],
	[385, 252],
	[70, 421],
	[175, 336],
	[195, 490],
	[245, 565],
	[408, 655],
	[448, 648],
	[95, 190],
	[75, 645],
] as const;

const LEFT_PADS = [
	[702, 42],
	[585, 80],
	[410, 130],
	[640, 164],
	[590, 192],
	[515, 312],
	[315, 376],
	[672, 456],
	[656, 474],
	[484, 538],
	[125, 421],
] as const;

/**
 * Subtle monochrome PCB / microchip branching traces with smooth optical bus pulses.
 */
export function ChipBackground() {
	return (
		<div
			aria-hidden="true"
			className="pointer-events-none fixed inset-0 z-0 overflow-hidden will-change-transform mask-[radial-gradient(ellipse_78%_70%_at_50%_22%,#000_55%,transparent_100%)]"
		>
			<svg
				viewBox="0 0 1440 700"
				fill="none"
				preserveAspectRatio="xMidYMin slice"
				className="h-full w-full"
			>
				<defs>
					<g id="ramify-chip-half">
						{LEFT_TRACES.map((d) => (
							<path
								key={d}
								d={d}
								stroke="currentColor"
								strokeWidth="1"
								strokeLinecap="round"
								strokeLinejoin="round"
							/>
						))}
						{LEFT_VIAS.map(([cx, cy]) => (
							<g key={`${cx}-${cy}`}>
								<circle cx={cx} cy={cy} r="3.5" stroke="currentColor" strokeWidth="1" />
								<circle cx={cx} cy={cy} r="1.25" fill="currentColor" />
							</g>
						))}
						{LEFT_PADS.map(([x, y]) => (
							<rect
								key={`${x}-${y}`}
								x={x - 2.5}
								y={y - 2.5}
								width="5"
								height="5"
								rx="1"
								fill="currentColor"
							/>
						))}
					</g>

					<radialGradient id="ramify-beam-gradient">
						<stop offset="0%" stopColor="white" stopOpacity="1" />
						<stop offset="35%" stopColor="white" stopOpacity="0.65" />
						<stop offset="70%" stopColor="white" stopOpacity="0.2" />
						<stop offset="100%" stopColor="white" stopOpacity="0" />
					</radialGradient>

					{PULSE_TRACES.map((pulse, idx) => (
						<path key={`p-${idx}`} id={`ramify-pulse-path-${idx}`} d={pulse.d} />
					))}

					{PULSE_TRACES.map((pulse, idx) => {
						const isOut = pulse.direction === 'out';
						return (
							<mask
								key={`m-${idx}`}
								id={`ramify-pulse-mask-${idx}`}
								maskUnits="userSpaceOnUse"
								x="0"
								y="0"
								width="1440"
								height="700"
							>
								<circle r="48" fill="url(#ramify-beam-gradient)" opacity={0}>
									<animateMotion
										dur={pulse.duration}
										begin={pulse.begin}
										repeatCount="indefinite"
										calcMode="spline"
										keyTimes="0;0.42;1"
										keyPoints={isOut ? '0;1;1' : '1;0;0'}
										keySplines="0.12 0.88 0.28 1; 0 0 1 1"
									>
										<mpath href={`#ramify-pulse-path-${idx}`} />
									</animateMotion>
									<animate
										attributeName="opacity"
										values="0;1;0.85;0;0"
										keyTimes="0;0.05;0.18;0.42;1"
										dur={pulse.duration}
										begin={pulse.begin}
										repeatCount="indefinite"
									/>
								</circle>
							</mask>
						);
					})}
				</defs>

				{/* Static subtle traces */}
				<g className="text-foreground/[0.035] dark:text-foreground/[0.045]">
					<path
						d="M 720 0 L 720 44 M 720 492 L 720 660"
						stroke="currentColor"
						strokeWidth="1"
						strokeLinecap="round"
					/>
					<circle cx="720" cy="492" r="3" fill="currentColor" />

					<use href="#ramify-chip-half" />
					<use href="#ramify-chip-half" transform="translate(1440 0) scale(-1 1)" />
				</g>

				{/* Continuous smooth masked gradient waves along PCB wires (desktop/tablet only) */}
				<g className="max-md:hidden motion-reduce:hidden">
					{PULSE_TRACES.map((pulse, idx) => (
						<path
							key={idx}
							d={pulse.d}
							transform={pulse.mirrored ? 'translate(1440 0) scale(-1 1)' : undefined}
							mask={`url(#ramify-pulse-mask-${idx})`}
							stroke="currentColor"
							strokeWidth="1.25"
							strokeLinecap="round"
							strokeLinejoin="round"
							className="text-foreground/25 dark:text-foreground/30"
						/>
					))}
				</g>
			</svg>
		</div>
	);
}
